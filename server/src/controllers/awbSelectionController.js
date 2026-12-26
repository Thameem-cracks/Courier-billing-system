
import CourierAWB from "../models/CourierAWB.js";
import mongoose from "mongoose";

const validShipmentTypes = [
  "DOCUMENT",
  "NON_DOCUMENT",
  "PARCEL",
];

export const selectWalkInAWB = async (req, res) => {
  try {
    const {
      courier,
      shipmentType,
      method,
      awbNumber,
    } = req.body;

    if (!mongoose.isValidObjectId(courier)) {
      return res.status(400).json({
        success: false,
        message: "Valid courier is required.",
      });
    }

    if (!validShipmentTypes.includes(shipmentType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment type.",
      });
    }

    if (!["AUTO", "MANUAL"].includes(method)) {
      return res.status(400).json({
        success: false,
        message: "Method must be AUTO or MANUAL.",
      });
    }

    const eligibilityFilter = {
      courier,
      status: "AVAILABLE",
      awbType: { $in: ["WALK_IN", "BOTH"] },
      shipmentType: { $in: [shipmentType, "ALL"] },
    };

    let awb;

    if (method === "AUTO") {
      awb = await CourierAWB.findOne(eligibilityFilter)
        .sort({ receivedDate: 1, _id: 1 })
        .select("_id awbNumber courier status awbType shipmentType")
        .lean();

      if (!awb) {
        return res.status(404).json({
          success: false,
          message: "No eligible available AWB found.",
        });
      }
    } else {
      const enteredNumber = String(awbNumber || "").trim().toUpperCase();

      if (!enteredNumber) {
        return res.status(400).json({
          success: false,
          message: "Enter the physical AWB number.",
        });
      }

      // First check the AWB record to provide a useful reason
      const registeredAWB = await CourierAWB.findOne({
        courier,
        awbNumber: enteredNumber,
      }).lean();

      if (!registeredAWB) {
        return res.status(404).json({
          success: false,
          message: "AWB is not registered for this courier.",
        });
      }

      if (registeredAWB.status !== "AVAILABLE") {
        return res.status(409).json({
          success: false,
          message: `AWB is ${registeredAWB.status}, not AVAILABLE.`,
        });
      }

      if (!["WALK_IN", "BOTH"].includes(registeredAWB.awbType)) {
        return res.status(409).json({
          success: false,
          message: "AWB is not eligible for Walk-in Booking.",
        });
      }

      if (
        ![shipmentType, "ALL"].includes(
          registeredAWB.shipmentType
        )
      ) {
        return res.status(409).json({
          success: false,
          message: "AWB does not match the shipment type.",
        });
      }

      awb = registeredAWB;
    }

    return res.status(200).json({
      success: true,
      message:
        method === "AUTO"
          ? "Available AWB selected successfully."
          : "Physical AWB verified successfully.",
      data: {
        awbId: awb._id,
        awbNumber: awb.awbNumber,
        courier: awb.courier,
        status: awb.status,
        shipmentType: awb.shipmentType,
        awbType: awb.awbType,
      },
    });
  } catch (error) {
    console.error("AWB selection error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify AWB.",
    });
  }
};
