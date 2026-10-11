
import mongoose from "mongoose";
import CourierAWB from "../models/CourierAWB.js";
import Courier from "../models/Courier.js";

const AWB_TYPES = ["WALK_IN", "CREDIT", "BOTH"];
const SHIPMENT_TYPES = [
  "DOCUMENT",
  "NON_DOCUMENT",
  "PARCEL",
  "ALL",
];

const normalize = (value) =>
  String(value ?? "").trim().toUpperCase();

const errorResponse = (res, status, message) =>
  res.status(status).json({
    success: false,
    message,
  });

// =====================================================
// VALIDATE COURIER
// =====================================================

const validateCourier = async (courierId) => {
  if (!mongoose.isValidObjectId(courierId)) {
    return {
      error: "Invalid courier ID.",
      status: 400,
    };
  }

  const courier = await Courier.findById(courierId);

  if (!courier) {
    return {
      error: "Courier not found.",
      status: 404,
    };
  }

  if (courier.isActive === false) {
    return {
      error: "Courier is inactive.",
      status: 400,
    };
  }

  return { courier };
};

// =====================================================
// CREATE SINGLE AWB
// POST /api/courier-awbs
// =====================================================

export const createCourierAWB = async (req, res) => {
  try {
    const {
      courier,
      awbNumber,
      awbType = "BOTH",
      shipmentType = "ALL",
      batchNumber = "",
      receivedDate,
      remarks = "",
    } = req.body;

    const checked = await validateCourier(courier);

    if (checked.error) {
      return errorResponse(
        res,
        checked.status,
        checked.error
      );
    }

    const number = String(awbNumber ?? "").trim();

    if (!number) {
      return errorResponse(
        res,
        400,
        "AWB number is required."
      );
    }

    const type = normalize(awbType);
    const shipment = normalize(shipmentType);

    if (!AWB_TYPES.includes(type)) {
      return errorResponse(
        res,
        400,
        "Invalid AWB type."
      );
    }

    if (!SHIPMENT_TYPES.includes(shipment)) {
      return errorResponse(
        res,
        400,
        "Invalid shipment type."
      );
    }

    const existing = await CourierAWB.findOne({
      courier,
      awbNumber: number,
    });

    if (existing) {
      return errorResponse(
        res,
        409,
        `AWB ${number} already exists for this courier.`
      );
    }

    const awb = await CourierAWB.create({
      courier,
      awbNumber: number,
      awbType: type,
      shipmentType: shipment,
      batchNumber: String(batchNumber).trim(),
      receivedDate: receivedDate || new Date(),
      remarks: String(remarks).trim(),
      createdBy: req.user?._id ?? null,
    });

    await awb.populate("courier", "courierName");

    return res.status(201).json({
      success: true,
      message: "AWB registered successfully.",
      awb,
    });
  } catch (error) {
    console.error("Create AWB Error:", error);

    if (error.code === 11000) {
      return errorResponse(
        res,
        409,
        "Duplicate AWB number for this courier."
      );
    }

    return errorResponse(
      res,
      500,
      "Unable to register AWB."
    );
  }
};

// =====================================================
// CREATE AWB RANGE
// POST /api/courier-awbs/bulk-range
// =====================================================

export const createCourierAWBRange = async (req, res) => {
  try {
    const {
      courier,
      startNumber,
      endNumber,
      awbType = "BOTH",
      shipmentType = "ALL",
      batchNumber = "",
      receivedDate,
      remarks = "",
    } = req.body;

    const checked = await validateCourier(courier);

    if (checked.error) {
      return errorResponse(
        res,
        checked.status,
        checked.error
      );
    }

    const start = String(startNumber ?? "").trim();
    const end = String(endNumber ?? "").trim();

    if (!/^\d+$/.test(start) || !/^\d+$/.test(end)) {
      return errorResponse(
        res,
        400,
        "Start and end AWB numbers must contain digits only."
      );
    }

    if (start.length !== end.length) {
      return errorResponse(
        res,
        400,
        "Start and end AWB numbers must have the same length."
      );
    }

    const startBig = BigInt(start);
    const endBig = BigInt(end);

    if (endBig < startBig) {
      return errorResponse(
        res,
        400,
        "End AWB number must be greater than or equal to start."
      );
    }

    const count = endBig - startBig + 1n;

    if (count > 1000n) {
      return errorResponse(
        res,
        400,
        "Maximum 1000 AWBs allowed per upload."
      );
    }

    const type = normalize(awbType);
    const shipment = normalize(shipmentType);

    if (
      !AWB_TYPES.includes(type) ||
      !SHIPMENT_TYPES.includes(shipment)
    ) {
      return errorResponse(
        res,
        400,
        "Invalid AWB type or shipment type."
      );
    }

    const numbers = [];

    for (let current = startBig; current <= endBig; current++) {
      numbers.push(
        current.toString().padStart(start.length, "0")
      );
    }

    // Check duplicates before inserting.
    const existing = await CourierAWB.find({
      courier,
      awbNumber: { $in: numbers },
    }).select("awbNumber");

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          "Some AWB numbers are already registered. No new AWBs were inserted.",
        duplicates: existing.map((item) => item.awbNumber),
      });
    }

    const documents = numbers.map((awbNumber) => ({
      courier,
      awbNumber,
      awbType: type,
      shipmentType: shipment,
      batchNumber: String(batchNumber).trim(),
      receivedDate: receivedDate || new Date(),
      remarks: String(remarks).trim(),
      createdBy: req.user?._id ?? null,
    }));

    // Ordered insert stops at the first database error.
    const inserted = await CourierAWB.insertMany(
      documents,
      { ordered: true }
    );

    return res.status(201).json({
      success: true,
      message: `${inserted.length} AWBs registered successfully.`,
      count: inserted.length,
      startNumber: start,
      endNumber: end,
    });
  } catch (error) {
    console.error("Create AWB Range Error:", error);

    if (error.code === 11000) {
      return errorResponse(
        res,
        409,
        "Duplicate AWB detected during insertion. Check the AWB register before retrying."
      );
    }

    return errorResponse(
      res,
      500,
      "Unable to register AWB range."
    );
  }
};

// =====================================================
// GET ALL AWBs
// GET /api/courier-awbs
// =====================================================

export const getCourierAWBs = async (req, res) => {
  try {
    const {
      courier,
      status,
      awbType,
      shipmentType,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const filter = {};

    if (courier) {
      if (!mongoose.isValidObjectId(courier)) {
        return errorResponse(
          res,
          400,
          "Invalid courier ID."
        );
      }
      filter.courier = courier;
    }

    if (status) {
      const normalizedStatus = normalize(status);

      if (
        ![
          "AVAILABLE",
          "ALLOCATED",
          "BOOKED",
          "CANCELLED",
          "DAMAGED",
        ].includes(normalizedStatus)
      ) {
        return errorResponse(
          res,
          400,
          "Invalid AWB status."
        );
      }

      filter.status = normalizedStatus;
    }

    if (awbType) {
      const type = normalize(awbType);

      if (!AWB_TYPES.includes(type)) {
        return errorResponse(res, 400, "Invalid AWB type.");
      }

      filter.awbType = type;
    }

    if (shipmentType) {
      const type = normalize(shipmentType);

      if (!SHIPMENT_TYPES.includes(type)) {
        return errorResponse(
          res,
          400,
          "Invalid shipment type."
        );
      }

      filter.shipmentType = type;
    }

    if (search) {
      const escaped = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.awbNumber = {
        $regex: escaped,
        $options: "i",
      };
    }

    const pageNumber = Math.max(
      1,
      Number.parseInt(page, 10) || 1
    );

    const pageLimit = Math.min(
      100,
      Math.max(1, Number.parseInt(limit, 10) || 50)
    );

    const [awbs, total] = await Promise.all([
      CourierAWB.find(filter)
        .populate("courier", "courierName")
        .sort({ createdAt: -1, _id: -1 })
        .skip((pageNumber - 1) * pageLimit)
        .limit(pageLimit),

      CourierAWB.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: awbs.length,
      total,
      page: pageNumber,
      totalPages: Math.ceil(total / pageLimit),
      awbs,
    });
  } catch (error) {
    console.error("Get AWBs Error:", error);

    return errorResponse(
      res,
      500,
      "Unable to fetch AWBs."
    );
  }
};
