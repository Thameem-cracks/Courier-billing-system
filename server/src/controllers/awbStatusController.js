
import mongoose from "mongoose";
import CourierAWB from "../models/CourierAWB.js";

// =====================================================
// UPDATE AWB STATUS
// PATCH /api/courier-awbs/:id/status
// =====================================================

export const updateAWBStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    // Validate AWB ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid AWB ID.",
      });
    }

    // Only manual cancellation/damage is permitted
    const allowedStatuses = ["CANCELLED", "DAMAGED"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Only CANCELLED or DAMAGED status can be set manually.",
      });
    }

    if (
      typeof remarks !== "string" ||
      !remarks.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Remarks are required when cancelling or damaging an AWB.",
      });
    }

    // Atomic update: only AVAILABLE AWBs may be changed
    const updatedAWB = await CourierAWB.findOneAndUpdate(
      {
        _id: id,
        status: "AVAILABLE",
      },
      {
        $set: {
          status,
          remarks: remarks.trim(),
          ...(req.user?._id && {
            updatedBy: req.user._id,
          }),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate("courier", "courierName");

    if (!updatedAWB) {
      const existingAWB = await CourierAWB.findById(id);

      if (!existingAWB) {
        return res.status(404).json({
          success: false,
          message: "AWB not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "Only AVAILABLE AWBs can be cancelled or marked damaged.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `AWB marked as ${status} successfully.`,
      awb: updatedAWB,
    });
  } catch (error) {
    console.error("Update AWB Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update AWB status.",
    });
  }
};
