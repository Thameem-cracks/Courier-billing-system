
import mongoose from "mongoose";

import CourierMisBatch from "../models/CourierMisBatch.js";
import CourierMisShipment from "../models/CourierMisShipment.js";
import CreditBooking from "../models/CreditBooking.js";

const normalize = (value) =>
  String(value || "").trim().toUpperCase();

function sendError(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

export const matchCourierMisBatch = async (req, res) => {
  try {
    const { batchId } = req.params;

    if (!mongoose.isValidObjectId(batchId)) {
      return sendError(res, 400, "Invalid MIS Batch ID.");
    }

    const batch = await CourierMisBatch.findById(batchId);

    if (!batch) {
      return sendError(res, 404, "MIS Batch not found.");
    }

    if (batch.status === "PROCESSING") {
      return sendError(
        res,
        409,
        "MIS import is still processing."
      );
    }

    const shipments = await CourierMisShipment.find({
      batch: batchId,
    }).lean();

    if (!shipments.length) {
      return sendError(
        res,
        404,
        "No MIS shipments found for this batch."
      );
    }

    const counts = {
      total: shipments.length,
      matched: 0,
      unmatched: 0,
      courierMismatch: 0,
      cancelled: 0,
      alreadyInvoiced: 0,
      ambiguous: 0,
    };

    const results = [];
    const operations = [];
    const numbers = [...new Set(shipments.map((shipment) => normalize(shipment.awbNumber)))];
    const bookingsByAwb = new Map();
    for (let offset = 0; offset < numbers.length; offset += 500) {
      const bookings = await CreditBooking.find({ awbNumber: { $in: numbers.slice(offset, offset + 500) } })
        .select("awbNumber client courier bookingStatus invoice invoiceStatus")
        .populate("courier", "courierCode").lean();
      for (const booking of bookings) {
        const matches = bookingsByAwb.get(booking.awbNumber) || [];
        matches.push(booking);
        bookingsByAwb.set(booking.awbNumber, matches);
      }
    }

    for (const shipment of shipments) {
      const awbNumber = normalize(shipment.awbNumber);

      const bookings = bookingsByAwb.get(awbNumber) || [];

      let matchStatus = "PENDING";
      let message = "";
      let booking = null;

      if (!bookings.length) {
        matchStatus = "UNMATCHED";
        message = "AWB not found in Credit Booking.";
        counts.unmatched++;
      } else {
        const courierMatches = bookings.filter((item) => {
          const code = normalize(
            item.courier?.courierCode ||
            item.courier?.code
          );

          return code === normalize(shipment.courierCode);
        });

        if (courierMatches.length > 1) {
          matchStatus = "AMBIGUOUS";
          message =
            "Multiple credit bookings match this courier and AWB.";
          counts.ambiguous++;
        } else if (courierMatches.length === 0) {
          matchStatus = "COURIER_MISMATCH";
          message =
            "Registered courier differs from MIS courier.";
          counts.courierMismatch++;
        } else {
          booking = courierMatches[0];

          if (booking.bookingStatus === "CANCELLED") {
            matchStatus = "CANCELLED";
            message = "Credit Booking is cancelled.";
            counts.cancelled++;
          } else if (
            booking.invoice ||
            booking.invoiceStatus === "INVOICED"
          ) {
            matchStatus = "ALREADY_INVOICED";
            message = "AWB already linked to an invoice.";
            counts.alreadyInvoiced++;
          } else {
            matchStatus = "MATCHED";
            message = "AWB matched successfully.";
            counts.matched++;
          }
        }
      }

      operations.push({ updateOne: {
        filter: { _id: shipment._id, invoice: null, billingStatus: { $nin: ["CLAIMED", "INVOICED"] } },
        update: {
          $set: {
            matchStatus,
            booking: booking?._id || null,
            client: booking?.client || null,
            matchedAt: new Date(),
            billingStatus:
              matchStatus === "MATCHED"
                ? "PENDING"
                : "NEEDS_REVIEW",
            validationErrors:
              matchStatus === "MATCHED" ? [] : [message],
          },
        },
      } });

      results.push({
        awbNumber,
        courierCode: shipment.courierCode,
        matchStatus,
        message,
      });
    }

    await CourierMisShipment.bulkWrite(operations, { ordered: false });
    return res.json({
      success: true,
      message: "MIS AWB matching completed.",
      batchId,
      counts,
      results,
    });
  } catch (error) {
    console.error("MIS AWB Matching Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to complete AWB matching.",
    });
  }
};

export const getCourierMisMatchingSummary = async (
  req,
  res
) => {
  try {
    const { batchId } = req.params;

    if (!mongoose.isValidObjectId(batchId)) {
      return sendError(res, 400, "Invalid MIS Batch ID.");
    }

    const batch = await CourierMisBatch.findById(batchId);

    if (!batch) {
      return sendError(res, 404, "MIS Batch not found.");
    }

    const shipments = await CourierMisShipment.find({
      batch: batchId,
    })
      .select(
        "awbNumber courierCode matchStatus billingStatus validationErrors"
      )
      .sort({ awbNumber: 1 })
      .lean();

    const counts = {
      total: shipments.length,
      matched: 0,
      unmatched: 0,
      courierMismatch: 0,
      cancelled: 0,
      alreadyInvoiced: 0,
      ambiguous: 0,
      pending: 0,
    };

    const statusKeys = {
      MATCHED: "matched",
      UNMATCHED: "unmatched",
      COURIER_MISMATCH: "courierMismatch",
      CANCELLED: "cancelled",
      ALREADY_INVOICED: "alreadyInvoiced",
      AMBIGUOUS: "ambiguous",
      PENDING: "pending",
    };

    for (const shipment of shipments) {
      const key =
        statusKeys[shipment.matchStatus || "PENDING"];

      if (key) counts[key]++;
    }

    return res.json({
      success: true,
      batchId,
      batchStatus: batch.status,
      counts,
      shipments,
    });
  } catch (error) {
    console.error("MIS Matching Summary Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch matching summary.",
    });
  }
};
