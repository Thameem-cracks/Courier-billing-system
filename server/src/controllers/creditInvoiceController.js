
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import CreditInvoice from "../models/CreditInvoice.js";
import CreditBooking from "../models/CreditBooking.js";
import CreditClient from "../models/CreditClient.js";

const round = (n) =>
  Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

const createError = (message, status = 400) =>
  Object.assign(new Error(message), { status });

function parsePeriod(fromDate, toDate) {
  const parse = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
      throw createError("Dates must use YYYY-MM-DD.");
    }

    const date = new Date(`${value}T00:00:00+05:30`);

    if (
      Number.isNaN(date.getTime()) ||
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date) !== value
    ) {
      throw createError("Invalid calendar date.");
    }

    return date;
  };

  const start = parse(fromDate);
  const lastDay = parse(toDate);

  if (start > lastDay) {
    throw createError("From Date cannot exceed To Date.");
  }

  const end = new Date(lastDay.getTime() + 86400000);

  return { start, end, lastDay };
}

function makeInvoiceNumber() {
  const date = new Date();
  const stamp =
    date.getFullYear() +
    String(date.getMonth() + 1).padStart(2, "0") +
    String(date.getDate()).padStart(2, "0");

  return `CINV-${stamp}-${randomUUID()
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase()}`;
}

function bookingQuery(client, start, end) {
  return {
    client,
    bookingDate: { $gte: start, $lt: end },
    bookingStatus: "BOOKED",
    invoice: null,
    invoiceStatus: { $ne: "INVOICED" },
  };
}

function totalsFor(bookings) {
  return bookings.reduce(
    (acc, b) => {
      acc.freight += Number(b.charges?.freight || 0);
      acc.fuelSurcharge += Number(
        b.charges?.fuelSurcharge || 0
      );
      acc.taxableAmount += Number(
        b.charges?.taxableAmount || 0
      );
      acc.gstAmount += Number(b.charges?.gstAmount || 0);
      acc.grandTotal += Number(
        b.charges?.totalAmount || 0
      );
      return acc;
    },
    {
      freight: 0,
      fuelSurcharge: 0,
      taxableAmount: 0,
      gstAmount: 0,
      grandTotal: 0,
    }
  );
}

function normalizeTotals(totals) {
  return Object.fromEntries(
    Object.entries(totals).map(([key, value]) => [
      key,
      round(value),
    ])
  );
}

// PREVIEW
export const previewCreditInvoice = async (req, res) => {
  try {
    const { client, fromDate, toDate } = req.body;

    if (!mongoose.isValidObjectId(client)) {
      throw createError("Select a valid Credit Client.");
    }

    const { start, end } = parsePeriod(fromDate, toDate);

    const creditClient = await CreditClient.findById(client);

    if (!creditClient) {
      throw createError("Credit Client not found.", 404);
    }

    const bookings = await CreditBooking.find(
      bookingQuery(client, start, end)
    )
      .populate("courier", "courierName name")
      .sort({ bookingDate: 1 })
      .lean();

    return res.json({
      success: true,
      client: creditClient,
      bookingCount: bookings.length,
      bookings,
      totals: normalizeTotals(totalsFor(bookings)),
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.status
        ? error.message
        : "Unable to preview credit invoice.",
    });
  }
};

// GENERATE INVOICE - STANDALONE MONGODB
export const generateCreditInvoice = async (req, res) => {
  let invoice = null;

  try {
    const { client, fromDate, toDate, remarks = "" } = req.body;

    if (!mongoose.isValidObjectId(client)) {
      throw createError("Select a valid Credit Client.");
    }

    const { start, end, lastDay } = parsePeriod(
      fromDate,
      toDate
    );

    const creditClient = await CreditClient.findById(client);

    if (!creditClient) {
      throw createError("Credit Client not found.", 404);
    }

    // Reserve an invoice ID first.
    invoice = await CreditInvoice.create({
      invoiceNumber: makeInvoiceNumber(),
      client,
      periodFrom: start,
      periodTo: lastDay,
      clientSnapshot: {
        companyName: creditClient.companyName,
        billingAddress: creditClient.billingAddress,
        city: creditClient.city,
        state: creditClient.state,
        pincode: creditClient.pincode,
        gstin: creditClient.gstin,
      },
      invoiceStatus: "DRAFT",
      generationStatus: "PROCESSING",
      remarks,
    });

    const candidates = await CreditBooking.find(
      bookingQuery(client, start, end)
    )
      .sort({ bookingDate: 1 })
      .select("_id")
      .lean();

    const claimedIds = [];

    for (const candidate of candidates) {
      const result = await CreditBooking.updateOne(
        {
          _id: candidate._id,
          ...bookingQuery(client, start, end),
        },
        {
          $set: {
            invoice: invoice._id,
            invoiceStatus: "INVOICED",
          },
        }
      );

      if (result.modifiedCount === 1) {
        claimedIds.push(candidate._id);
      }
    }

    if (claimedIds.length === 0) {
      await CreditInvoice.deleteOne({
        _id: invoice._id,
        generationStatus: "PROCESSING",
      });

      return res.status(409).json({
        success: false,
        message: "No uninvoiced bookings found for this period.",
      });
    }

    const bookings = await CreditBooking.find({
      _id: { $in: claimedIds },
      invoice: invoice._id,
    })
      .populate("courier", "courierName name")
      .sort({ bookingDate: 1 })
      .lean();

    const lines = bookings.map((b) => ({
      booking: b._id,
      bookingDate: b.bookingDate,
      awbNumber: b.awbNumber,
      courierName:
        b.courier?.courierName ||
        b.courier?.name ||
        "",
      receiverName: b.receiver?.name || "",
      destination: b.destination,
      weightGrams: b.weightGrams,
      freight: round(b.charges?.freight),
      fuelSurcharge: round(b.charges?.fuelSurcharge),
      taxableAmount: round(b.charges?.taxableAmount),
      gstAmount: round(b.charges?.gstAmount),
      totalAmount: round(b.charges?.totalAmount),
    }));

    const totals = normalizeTotals(totalsFor(bookings));

    const saved = await CreditInvoice.findOneAndUpdate(
      {
        _id: invoice._id,
        generationStatus: "PROCESSING",
      },
      {
        $set: {
          lines,
          bookingCount: bookings.length,
          subtotal: totals.taxableAmount,
          gstAmount: totals.gstAmount,
          grandTotal: totals.grandTotal,
          generationStatus: "COMPLETE",
        },
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!saved) {
      throw createError(
        "Invoice finalization requires administrator review.",
        409
      );
    }

    return res.status(201).json({
      success: true,
      message: "Credit Invoice generated successfully.",
      invoice: saved,
    });
  } catch (error) {
    console.error("Generate Credit Invoice:", error);

    // Keep claims intact for reconciliation; never release
    // bookings blindly after a partial failure.
    if (invoice?._id) {
      try {
        await CreditInvoice.updateOne(
          {
            _id: invoice._id,
            generationStatus: "PROCESSING",
          },
          { $set: { generationStatus: "NEEDS_REVIEW" } }
        );
      } catch (recoveryError) {
        console.error("Invoice recovery marker:", recoveryError);
      }
    }

    return res.status(error.status || 500).json({
      success: false,
      message: invoice
        ? "Invoice generation may be incomplete. Do not retry " +
          "until the invoice is reviewed."
        : error.status
          ? error.message
          : "Unable to generate invoice.",
      ...(invoice ? { invoiceId: invoice._id } : {}),
    });
  }
};

// INVOICE REGISTER
export const getCreditInvoices = async (req, res) => {
  try {
    const filter = {};

    if (req.query.client) {
      if (!mongoose.isValidObjectId(req.query.client)) {
        throw createError("Invalid Credit Client ID.");
      }
      filter.client = req.query.client;
    }

    const invoices = await CreditInvoice.find(filter)
      .populate("client", "companyName clientCode")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.status
        ? error.message
        : "Unable to fetch invoices.",
    });
  }
};

// SINGLE INVOICE
export const getCreditInvoiceById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw createError("Invalid Invoice ID.");
    }

    const invoice = await CreditInvoice.findById(
      req.params.id
    )
      .populate("client", "companyName clientCode")
      .lean();

    if (!invoice) {
      throw createError("Invoice not found.", 404);
    }

    return res.json({ success: true, invoice });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.status
        ? error.message
        : "Unable to fetch invoice.",
    });
  }
};

export const finalizeCreditInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const invoice = await CreditInvoice.findById(id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    if (invoice.invoiceStatus !== "DRAFT") {
      return res.status(409).json({
        success: false,
        message: "Only draft invoices can be finalized.",
      });
    }

    if (
      invoice.generationStatus !== "COMPLETE" ||
      !invoice.bookingCount ||
      invoice.lines.length !== invoice.bookingCount
    ) {
      return res.status(409).json({
        success: false,
        message: "Invoice generation is incomplete.",
      });
    }

    const linkedCount = await CreditBooking.countDocuments({
      invoice: invoice._id,
      invoiceStatus: "INVOICED",
      bookingStatus: "BOOKED",
    });

    if (linkedCount !== invoice.bookingCount) {
      return res.status(409).json({
        success: false,
        message:
          "Invoice booking allocations do not match. " +
          "Reconciliation is required.",
      });
    }

    const updated = await CreditInvoice.findOneAndUpdate(
      {
        _id: invoice._id,
        invoiceStatus: "DRAFT",
        generationStatus: "COMPLETE",
      },
      {
        $set: {
          invoiceStatus: "FINAL",
          finalizedAt: new Date(),
          paidAmount: 0,
          outstandingAmount: invoice.grandTotal,
          paymentStatus: "UNPAID",
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: "Invoice status changed. Refresh and retry.",
      });
    }

    return res.json({
      success: true,
      message: "Invoice finalized successfully.",
      invoice: updated,
    });
  } catch (error) {
    console.error("Finalize Credit Invoice:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to finalize invoice.",
    });
  }
};

