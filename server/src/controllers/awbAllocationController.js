
import mongoose from "mongoose";
import CourierAWB from "../models/CourierAWB.js";

// =====================================================
// ALLOCATE AWB FOR WALK-IN BOOKING
// =====================================================

export const allocateWalkInAWB = async (req, res) => {
  try {
    const { awbId, shipmentType } = req.body;

    if (!mongoose.isValidObjectId(awbId)) {
      return res.status(400).json({
        success: false,
        message: "Valid AWB ID is required.",
      });
    }

    const validShipmentTypes = [
      "DOCUMENT",
      "NON_DOCUMENT",
      "PARCEL",
    ];

    if (!validShipmentTypes.includes(shipmentType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment type.",
      });
    }

    // Atomic update prevents duplicate allocation.
    const awb = await CourierAWB.findOneAndUpdate(
      {
        _id: awbId,
        status: "AVAILABLE",
        awbType: { $in: ["WALK_IN", "BOTH"] },
        shipmentType: { $in: [shipmentType, "ALL"] },
      },
      {
        $set: {
          status: "ALLOCATED",
          updatedBy: req.user._id,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate("courier", "courierName");

    if (!awb) {
      return res.status(409).json({
        success: false,
        message:
          "AWB is unavailable, already allocated, or incompatible with this booking.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "AWB allocated successfully.",
      awb,
    });
  } catch (error) {
    console.error("AWB Allocation Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to allocate AWB.",
    });
  }
};
