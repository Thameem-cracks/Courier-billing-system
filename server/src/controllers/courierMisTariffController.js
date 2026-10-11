
import mongoose from "mongoose";

import CourierMisBatch from "../models/CourierMisBatch.js";
import CourierMisShipment from "../models/CourierMisShipment.js";
import CreditBooking from "../models/CreditBooking.js";

import {
  getCreditBookingCharges,
} from "../services/creditTariffService.js";

const normalize = (value) =>
  String(value || "").trim().toUpperCase();

const round2 = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const sendError = (res, status, message) =>
  res.status(status).json({
    success: false,
    message,
  });

export const calculateCourierMisTariffs = async (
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
      matchStatus: "MATCHED",
      invoice: null,
      billingStatus: { $in: ["PENDING", "NEEDS_REVIEW"] },
    }).lean();

    const counts = {
      total: shipments.length,
      ready: 0,
      needsReview: 0,
      alreadyInvoiced: 0,
    };

    const results = [];

    for (const shipment of shipments) {
      const errors = [];

      const booking = await CreditBooking.findById(
        shipment.booking
      ).lean();

      if (!booking) {
        errors.push("Registered Credit Booking not found.");
      }

      if (
        booking &&
        (
          booking.bookingStatus !== "BOOKED" ||
          booking.invoice ||
          booking.invoiceStatus === "INVOICED"
        )
      ) {
        errors.push(
          "Booking is cancelled or already invoiced."
        );
      }

      // Destination must be verified against the
      // booking's configured tariff destination.
      //
      // The MIS city/pincode cannot automatically
      // be assumed to equal the tariff zone.
      const misDestination = normalize(
        shipment.destinationCity
      );

      if (
        booking &&
        misDestination !== normalize(booking.destination)
      ) {
        errors.push(
          "MIS destination differs from booking destination. " +
          "Review destination-to-tariff mapping."
        );
      }

      if (
        booking &&
        normalize(shipment.shipmentType) !==
          normalize(booking.shipmentType)
      ) {
        errors.push(
          "MIS shipment type differs from booking."
        );
      }

      // Use the MIS chargeable weight when provided.
      // Otherwise use the larger of actual and
      // volumetric weight, subject to tariff rules.
      const actualWeight = Number(
        shipment.actualWeightGrams || 0
      );

      const volumetricWeight = Number(
        shipment.volumetricWeightGrams || 0
      );

      const reportedChargeable = Number(
        shipment.chargeableWeightGrams || 0
      );

      const chargeableWeight =
        reportedChargeable > 0
          ? reportedChargeable
          : Math.max(actualWeight, volumetricWeight);

      if (
        !Number.isFinite(chargeableWeight) ||
        chargeableWeight <= 0
      ) {
        errors.push("Invalid MIS chargeable weight.");
      }

      // Initial strict rule: differences require review.
      if (
        booking &&
        chargeableWeight !== Number(booking.weightGrams)
      ) {
        errors.push(
          "MIS chargeable weight differs from booking weight."
        );
      }

      if (errors.length) {
        await CourierMisShipment.updateOne(
          {
            _id: shipment._id,
            invoice: null,
            billingStatus: { $ne: "INVOICED" },
          },
          {
            $set: {
              billingStatus: "NEEDS_REVIEW",
              validationErrors: errors,
              sellingFreight: null,
              sellingFuel: null,
              sellingGST: null,
              sellingTotal: null,
              tariffSnapshot: null,
            },
          }
        );

        counts.needsReview++;

        results.push({
          awbNumber: shipment.awbNumber,
          status: "NEEDS_REVIEW",
          errors,
        });

        continue;
      }

      try {
        const pricing = await getCreditBookingCharges({
          client: booking.client,
          courier: booking.courier,
          destination: booking.destination,
          shipmentType: booking.shipmentType,
          mode: booking.mode,
          shipmentWeight: chargeableWeight,
        });

        const charges = pricing.charges;

        const updated = await CourierMisShipment.updateOne(
          {
            _id: shipment._id,
            matchStatus: "MATCHED",
            invoice: null,
            billingStatus: {
              $in: ["PENDING", "NEEDS_REVIEW"],
            },
          },
          {
            $set: {
              client: booking.client,
              booking: booking._id,
              billingStatus: "READY",
              validationErrors: [],
              sellingFreight: round2(charges.freight),
              sellingFuel: round2(charges.fuelSurcharge),
              sellingGST: round2(charges.gstAmount),
              sellingTotal: round2(charges.totalAmount),
              tariffSnapshot: {
                tariffId: pricing.tariffId,
                destination: booking.destination,
                shipmentType: booking.shipmentType,
                mode: booking.mode,
                chargeableWeightGrams: chargeableWeight,
                charges: {
                  ...charges,
                },
                calculatedAt: new Date(),
              },
            },
          }
        );

        if (updated.modifiedCount === 1) {
          counts.ready++;

          results.push({
            awbNumber: shipment.awbNumber,
            status: "READY",
            sellingTotal: round2(charges.totalAmount),
          });
        } else {
          counts.alreadyInvoiced++;
        }
      } catch (error) {
        await CourierMisShipment.updateOne(
          {
            _id: shipment._id,
            invoice: null,
            billingStatus: { $ne: "INVOICED" },
          },
          {
            $set: {
              billingStatus: "NEEDS_REVIEW",
              validationErrors: [error.message],
              sellingFreight: null,
              sellingFuel: null,
              sellingGST: null,
              sellingTotal: null,
              tariffSnapshot: null,
            },
          }
        );

        counts.needsReview++;

        results.push({
          awbNumber: shipment.awbNumber,
          status: "NEEDS_REVIEW",
          errors: [error.message],
        });
      }
    }

    return res.json({
      success: true,
      message: "MIS tariff calculation completed.",
      batchId,
      counts,
      results,
    });
  } catch (error) {
    console.error("MIS Tariff Calculation:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate MIS tariffs.",
    });
  }
};

export const getCourierMisTariffSummary = async (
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
        "awbNumber courierCode matchStatus billingStatus " +
        "sellingFreight sellingFuel sellingGST sellingTotal " +
        "validationErrors client"
      )
      .populate("client", "companyName clientCode")
      .sort({ awbNumber: 1 })
      .lean();

    const totals = {
      totalShipments: shipments.length,
      ready: 0,
      needsReview: 0,
      invoiced: 0,
      readyAmount: 0,
    };

    for (const shipment of shipments) {
      if (shipment.billingStatus === "READY") {
        totals.ready++;
        totals.readyAmount += Number(
          shipment.sellingTotal || 0
        );
      }

      if (shipment.billingStatus === "NEEDS_REVIEW") {
        totals.needsReview++;
      }

      if (shipment.billingStatus === "INVOICED") {
        totals.invoiced++;
      }
    }

    totals.readyAmount = round2(totals.readyAmount);

    return res.json({
      success: true,
      batchId,
      totals,
      shipments,
    });
  } catch (error) {
    console.error("MIS Tariff Summary:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch MIS tariff summary.",
    });
  }
};
