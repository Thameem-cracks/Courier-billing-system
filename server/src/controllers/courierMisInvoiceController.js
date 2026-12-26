
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import CourierMisBatch from "../models/CourierMisBatch.js";
import CourierMisShipment from "../models/CourierMisShipment.js";
import CreditBooking from "../models/CreditBooking.js";
import CreditInvoice from "../models/CreditInvoice.js";
import CreditClient from "../models/CreditClient.js";

const round2 = (value) =>
  Math.round(
    (Number(value || 0) + Number.EPSILON) * 100
  ) / 100;

const errorResponse = (res, status, message) =>
  res.status(status).json({
    success: false,
    message,
  });

function createInvoiceNumber() {
  const stamp = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  return (
    `MIS-${stamp}-` +
    randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()
  );
}

function getClientSnapshot(client) {
  return {
    companyName: client.companyName || "",
    billingAddress: client.billingAddress || "",
    city: client.city || "",
    state: client.state || "",
    pincode: client.pincode || "",
    gstin: client.gstin || "",
  };
}

function makeInvoiceLine(shipment, booking) {
  const charges = shipment.tariffSnapshot?.charges;

  if (
    !charges ||
    !Number.isFinite(Number(charges.totalAmount))
  ) {
    throw new Error(
      `Missing tariff snapshot for AWB ${shipment.awbNumber}`
    );
  }

  return {
    booking: booking._id,
    bookingDate: booking.bookingDate,
    awbNumber: booking.awbNumber,
    courierName:
      booking.courier?.courierName ||
      booking.courier?.name ||
      "",
    receiverName: booking.receiver?.name || "",
    destination: booking.destination,
    weightGrams:
      shipment.tariffSnapshot.chargeableWeightGrams,
    freight: round2(charges.freight),
    fuelSurcharge: round2(charges.fuelSurcharge),
    taxableAmount: round2(charges.taxableAmount),
    gstAmount: round2(charges.gstAmount),
    totalAmount: round2(charges.totalAmount),
  };
}

function calculateTotals(lines) {
  return {
    subtotal: round2(
      lines.reduce(
        (sum, line) => sum + line.taxableAmount,
        0
      )
    ),
    gstAmount: round2(
      lines.reduce(
        (sum, line) => sum + line.gstAmount,
        0
      )
    ),
    grandTotal: round2(
      lines.reduce(
        (sum, line) => sum + line.totalAmount,
        0
      )
    ),
  };
}

async function reserveInvoice(batch, clientId) {
  const client = await CreditClient.findById(clientId).lean();

  if (!client) {
    throw new Error(`Credit client ${clientId} not found.`);
  }

  const start = batch.billingMonth ? new Date(batch.billingMonth + "-01T00:00:00.000Z") : batch.createdAt;
  const end = batch.billingMonth ? new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1) - 1) : batch.createdAt;
  const invoice = await CreditInvoice.findOneAndUpdate(
    {
      misBatch: batch._id,
      client: clientId,
      invoiceSource: "COURIER_MIS",
    },
    {
      $setOnInsert: {
        invoiceNumber: createInvoiceNumber(),
        invoiceDate: new Date(),
        client: clientId,
        periodFrom: start,
        periodTo: end,
        clientSnapshot: getClientSnapshot(client),
        invoiceSource: "COURIER_MIS",
        misBatch: batch._id,
        invoiceStatus: "DRAFT",
        generationStatus: "PROCESSING",
        paymentStatus: "UNPAID",
        remarks: `Generated from Courier MIS batch ${batch._id}`,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (
    invoice.invoiceStatus !== "DRAFT" ||
    invoice.generationStatus === "COMPLETE"
  ) {
    throw new Error(
      `Invoice ${invoice.invoiceNumber} is not available for generation.`
    );
  }

  return invoice;
}

async function processClient(batch, clientId) {
  const invoice = await reserveInvoice(batch, clientId);

  const shipments = await CourierMisShipment.find({
    batch: batch._id,
    client: clientId,
    matchStatus: "MATCHED",
    billingStatus: { $in: ["READY", "CLAIMED"] },
  }).sort({ awbNumber: 1 }).lean();

  for (const shipment of shipments) {
    if (!shipment.booking || !shipment.tariffSnapshot?.charges) {
      throw new Error(
        `Missing booking or tariff for ${shipment.awbNumber}`
      );
    }

    const booking = await CreditBooking.findById(
      shipment.booking
    ).lean();

    if (!booking) {
      throw new Error(
        `Booking missing for ${shipment.awbNumber}`
      );
    }

    if (
      String(booking.client) !== String(clientId) ||
      booking.bookingStatus !== "BOOKED"
    ) {
      throw new Error(
        `Booking validation failed for ${shipment.awbNumber}`
      );
    }

    if (
      booking.invoice &&
      String(booking.invoice) !== String(invoice._id)
    ) {
      // Another invoice already owns this booking.
      // Never overwrite its allocation.
      await CourierMisShipment.updateOne(
        {
          _id: shipment._id,
          billingStatus: "READY",
          invoice: null,
        },
        {
          $set: {
            billingStatus: "NEEDS_REVIEW",
            validationErrors: [
              "Booking already allocated to another invoice.",
            ],
          },
        }
      );

      continue;
    }

    if (!booking.invoice) {
      const claim = await CreditBooking.updateOne(
        {
          _id: booking._id,
          client: clientId,
          bookingStatus: "BOOKED",
          invoice: null,
          invoiceStatus: { $ne: "INVOICED" },
        },
        {
          $set: {
            invoice: invoice._id,
            invoiceStatus: "INVOICED",
          },
        }
      );

      if (claim.modifiedCount !== 1) {
        // A competing invoice may have claimed it.
        throw new Error(
          `Concurrent booking allocation for ${shipment.awbNumber}`
        );
      }
    }

    const shipmentClaim = await CourierMisShipment.updateOne(
      {
        _id: shipment._id,
        batch: batch._id,
        billingStatus: { $in: ["READY", "CLAIMED"] },
        $or: [
          { invoice: null },
          { invoice: invoice._id },
        ],
      },
      {
        $set: {
          invoice: invoice._id,
          billingStatus: "CLAIMED",
        },
      }
    );

    if (shipmentClaim.matchedCount !== 1) {
      throw new Error(
        `MIS shipment claim failed for ${shipment.awbNumber}`
      );
    }
  }

  // Rebuild from persisted claims. This is safer than
  // relying on an in-memory list during recovery.
  const claimed = await CourierMisShipment.find({
    batch: batch._id,
    client: clientId,
    invoice: invoice._id,
    billingStatus: { $in: ["CLAIMED", "INVOICED"] },
  })
    .populate({
      path: "booking",
      populate: {
        path: "courier",
        select: "courierName name",
      },
    })
    .sort({ awbNumber: 1 })
    .lean();

  if (!claimed.length) {
    // Preserve the invoice for review rather than
    // deleting it while concurrent work is possible.
    throw new Error(
      `No claimed shipments for client ${clientId}.`
    );
  }

  const lines = [];

  for (const shipment of claimed) {
    const booking = shipment.booking;

    if (
      !booking ||
      String(booking.invoice) !== String(invoice._id) ||
      booking.invoiceStatus !== "INVOICED"
    ) {
      throw new Error(
        `Booking allocation mismatch for ${shipment.awbNumber}`
      );
    }

    lines.push(makeInvoiceLine(shipment, booking));
  }

  const totals = calculateTotals(lines);

  const saved = await CreditInvoice.findOneAndUpdate(
    {
      _id: invoice._id,
      invoiceStatus: "DRAFT",
      generationStatus: "PROCESSING",
    },
    {
      $set: {
        lines,
        bookingCount: lines.length,
        subtotal: totals.subtotal,
        gstAmount: totals.gstAmount,
        grandTotal: totals.grandTotal,
        paidAmount: 0,
        outstandingAmount: 0,
        paymentStatus: "UNPAID",
        generationStatus: "COMPLETE",
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (!saved) {
    throw new Error(
      `Unable to complete invoice ${invoice.invoiceNumber}.`
    );
  }

  await CourierMisShipment.updateMany(
    {
      batch: batch._id,
      client: clientId,
      invoice: invoice._id,
      billingStatus: "CLAIMED",
    },
    {
      $set: { billingStatus: "INVOICED" },
    }
  );

  return {
    invoiceId: saved._id,
    invoiceNumber: saved.invoiceNumber,
    clientId,
    bookingCount: saved.bookingCount,
    grandTotal: saved.grandTotal,
    invoiceStatus: saved.invoiceStatus,
  };
}

export const generateCourierMisDrafts = async (req, res) => {
  const { batchId } = req.params;

  if (!mongoose.isValidObjectId(batchId)) {
    return errorResponse(res, 400, "Invalid MIS Batch ID.");
  }

  const batch = await CourierMisBatch.findById(batchId);

  if (!batch) {
    return errorResponse(res, 404, "MIS Batch not found.");
  }

  // Only one request can acquire the billing run.
  const locked = await CourierMisBatch.findOneAndUpdate(
    {
      _id: batchId,
      billingRunState: "IDLE",
    },
    {
      $set: {
        billingRunState: "RUNNING",
        billingStartedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );

  if (!locked) {
    return errorResponse(
      res,
      409,
      "This batch is already processed, processing, or requires reconciliation."
    );
  }

  const generated = [];

  try {
    const readyShipments = await CourierMisShipment.find({
      batch: batchId,
      matchStatus: "MATCHED",
      billingStatus: "READY",
      invoice: null,
      client: { $ne: null },
      tariffSnapshot: { $ne: null },
    })
      .select("client")
      .lean();

    const clientIds = [
      ...new Set(
        readyShipments.map((item) => String(item.client))
      ),
    ];

    if (!clientIds.length) {
      await CourierMisBatch.updateOne(
        {
          _id: batchId,
          billingRunState: "RUNNING",
        },
        {
          $set: {
            billingRunState: "DONE",
            billingCompletedAt: new Date(),
          },
        }
      );

      return res.json({
        success: true,
        message: "No eligible shipments for new draft invoices.",
        generated: [],
      });
    }

    for (const clientId of clientIds) {
      const result = await processClient(
        locked,
        clientId
      );

      generated.push(result);
    }

    await CourierMisBatch.updateOne(
      {
        _id: batchId,
        billingRunState: "RUNNING",
      },
      {
        $set: {
          billingRunState: "DONE",
          billingCompletedAt: new Date(),
        },
      }
    );

    return res.status(201).json({
      success: true,
      message: "Client-wise MIS draft invoices generated.",
      batchId,
      generatedCount: generated.length,
      generated,
    });
  } catch (error) {
    console.error("MIS invoice generation:", error);

    // Do not release invoice/booking claims automatically.
    await CourierMisBatch.updateOne(
      { _id: batchId },
      {
        $set: {
          billingRunState: "NEEDS_REVIEW",
        },
      }
    );

    await CreditInvoice.updateMany(
      {
        misBatch: batchId,
        invoiceSource: "COURIER_MIS",
        generationStatus: "PROCESSING",
      },
      {
        $set: {
          generationStatus: "NEEDS_REVIEW",
        },
      }
    );

    return res.status(409).json({
      success: false,
      message:
        "MIS invoice generation requires reconciliation. " +
        "Do not re-upload or reset the batch until allocations are checked.",
      batchId,
      generated,
      error: error.message,
    });
  }
};

export const getCourierMisInvoices = async (req, res) => {
  try {
    const { batchId } = req.params;

    if (!mongoose.isValidObjectId(batchId)) {
      return errorResponse(res, 400, "Invalid MIS Batch ID.");
    }

    const invoices = await CreditInvoice.find({
      misBatch: batchId,
      invoiceSource: "COURIER_MIS",
    })
      .populate("client", "companyName clientCode")
      .sort({ createdAt: 1 })
      .lean();

    return res.json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    console.error("Get MIS invoices:", error);

    return errorResponse(
      res,
      500,
      "Unable to fetch MIS invoices."
    );
  }
};
