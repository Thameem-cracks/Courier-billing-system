
import mongoose from "mongoose";
import WalkInTariff from "../models/WalkInTariff.js";
import Courier from "../models/Courier.js";

// =====================================================
// HELPERS
// =====================================================

const normalize = (value) =>
  String(value ?? "").trim().toUpperCase();

const SHIPMENT_TYPES = [
  "DOCUMENT",
  "NON_DOCUMENT",
  "PARCEL",
];

const MODES = ["AIR", "SURFACE"];

const MAX_DATE = new Date("9999-12-31T00:00:00.000Z");

const isObjectId = (id) =>
  mongoose.isValidObjectId(id) &&
  /^[a-f\d]{24}$/i.test(String(id));

const fail = (status, message, field) => {
  const error = new Error(message);
  error.status = status;
  error.field = field;
  throw error;
};

const sendError = (res, error) => {
  console.error("Walk-in Tariff Error:", error);

  const status =
    error.status ||
    (error.name === "ValidationError" ? 400 : 500);

  return res.status(status).json({
    success: false,
    ...(error.field ? { field: error.field } : {}),
    message:
      status === 500
        ? "Unable to process walk-in tariff. Check server logs."
        : error.message,
  });
};

const parseMoney = (value, field, defaultValue) => {
  const actual =
    value === undefined ? defaultValue : value;

  if (
    actual === null ||
    actual === "" ||
    typeof actual === "boolean" ||
    !Number.isFinite(Number(actual)) ||
    Number(actual) < 0
  ) {
    fail(400, `${field} must be a non-negative number.`, field);
  }

  return Number(actual);
};

const parseWeight = (value, field) => {
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    typeof value === "boolean" ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 1
  ) {
    fail(
      400,
      `${field} must be a positive whole number in grams.`,
      field
    );
  }

  return Number(value);
};

const parseDate = (value, field, required = false) => {
  if (value === null || value === "" || value === undefined) {
    if (required) {
      fail(400, `${field} is required.`, field);
    }
    return null;
  }

  // Use UTC midnight for date-only values.
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    fail(400, `${field} must be YYYY-MM-DD.`, field);
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    fail(400, `Invalid ${field}.`, field);
  }

  return date;
};

const toDateInput = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : null;

const validateCourier = async (id) => {
  if (!isObjectId(id)) {
    fail(400, "Invalid courier ID.", "courier");
  }

  const courier = await Courier.findById(id);

  if (!courier) {
    fail(404, "Courier not found.", "courier");
  }

  if (courier.isActive === false) {
    fail(400, "Selected courier is inactive.", "courier");
  }

  return courier;
};

// =====================================================
// BUILD & VALIDATE TARIFF PAYLOAD
// Works for CREATE and UPDATE
// =====================================================

const buildTariffData = async (body, existing = null) => {
  const current = existing
    ? existing.toObject()
    : {};

  const data = {
    courier:
      body.courier !== undefined
        ? body.courier
        : current.courier,

    tariffName:
      body.tariffName !== undefined
        ? body.tariffName
        : current.tariffName,

    destination:
      body.destination !== undefined
        ? body.destination
        : current.destination,

    shipmentType:
      body.shipmentType !== undefined
        ? body.shipmentType
        : current.shipmentType,

    mode:
      body.mode !== undefined
        ? body.mode
        : current.mode,

    startingWeight:
      body.startingWeight !== undefined
        ? body.startingWeight
        : current.startingWeight,

    endingWeight:
      body.endingWeight !== undefined
        ? body.endingWeight
        : current.endingWeight,

    baseRate:
      body.baseRate !== undefined
        ? body.baseRate
        : current.baseRate,

    minimumCharge:
      body.minimumCharge !== undefined
        ? body.minimumCharge
        : current.minimumCharge ?? 0,

    fuelSurchargePercent:
      body.fuelSurchargePercent !== undefined
        ? body.fuelSurchargePercent
        : current.fuelSurchargePercent ?? 0,

    gstPercent:
      body.gstPercent !== undefined
        ? body.gstPercent
        : current.gstPercent ?? 18,

    effectiveFrom:
      body.effectiveFrom !== undefined
        ? body.effectiveFrom
        : toDateInput(current.effectiveFrom),

    effectiveTo:
      body.effectiveTo !== undefined
        ? body.effectiveTo
        : toDateInput(current.effectiveTo),

    remarks:
      body.remarks !== undefined
        ? body.remarks
        : current.remarks ?? "",
  };

  await validateCourier(data.courier);

  if (
    typeof data.tariffName !== "string" ||
    !data.tariffName.trim()
  ) {
    fail(400, "Tariff name is required.", "tariffName");
  }

  if (
    typeof data.destination !== "string" ||
    !data.destination.trim()
  ) {
    fail(400, "Destination is required.", "destination");
  }

  data.tariffName = data.tariffName.trim();
  data.destination = normalize(data.destination);
  data.shipmentType = normalize(data.shipmentType);
  data.mode = normalize(data.mode);

  if (!SHIPMENT_TYPES.includes(data.shipmentType)) {
    fail(
      400,
      "Shipment type must be DOCUMENT, NON_DOCUMENT or PARCEL.",
      "shipmentType"
    );
  }

  if (!MODES.includes(data.mode)) {
    fail(400, "Mode must be AIR or SURFACE.", "mode");
  }

  data.startingWeight = parseWeight(
    data.startingWeight,
    "startingWeight"
  );

  data.endingWeight = parseWeight(
    data.endingWeight,
    "endingWeight"
  );

  if (data.endingWeight < data.startingWeight) {
    fail(
      400,
      "Ending weight cannot be smaller than starting weight.",
      "endingWeight"
    );
  }

  data.baseRate = parseMoney(data.baseRate, "baseRate");
  data.minimumCharge = parseMoney(
    data.minimumCharge,
    "minimumCharge",
    0
  );

  data.fuelSurchargePercent = parseMoney(
    data.fuelSurchargePercent,
    "fuelSurchargePercent",
    0
  );

  data.gstPercent = parseMoney(
    data.gstPercent,
    "gstPercent",
    18
  );

  data.effectiveFrom = parseDate(
    data.effectiveFrom,
    "effectiveFrom",
    true
  );

  data.effectiveTo = parseDate(
    data.effectiveTo,
    "effectiveTo"
  );

  if (
    data.effectiveTo &&
    data.effectiveTo < data.effectiveFrom
  ) {
    fail(
      400,
      "Effective To cannot be earlier than Effective From.",
      "effectiveTo"
    );
  }

  if (typeof data.remarks !== "string") {
    fail(400, "Remarks must be text.", "remarks");
  }

  data.remarks = data.remarks.trim();

  return data;
};

// =====================================================
// FIND OVERLAPPING ACTIVE TARIFF
//
// Same courier + destination + shipment type + mode
// AND overlapping inclusive weight ranges
// AND overlapping effective dates
// =====================================================

const findConflict = async (data, excludeId = null) => {
  const query = {
    courier: data.courier,
    destination: data.destination,
    shipmentType: data.shipmentType,
    mode: data.mode,
    isActive: true,

    startingWeight: { $lte: data.endingWeight },
    endingWeight: { $gte: data.startingWeight },

    effectiveFrom: {
      $lte: data.effectiveTo || MAX_DATE,
    },

    $or: [
      { effectiveTo: null },
      { effectiveTo: { $gte: data.effectiveFrom } },
    ],
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  return WalkInTariff.findOne(query);
};

const rejectConflict = async (data, excludeId = null) => {
  const conflict = await findConflict(data, excludeId);

  if (conflict) {
    fail(
      409,
      `Overlapping active tariff exists: "${conflict.tariffName}" ` +
        `(${conflict.startingWeight}–${conflict.endingWeight} grams). ` +
        `Check weight range and effective dates.`
    );
  }
};

const populateTariff = (query) =>
  query
    .populate(
      "courier",
      "courierCode courierName shortName logo isActive"
    )
    .populate("createdBy", "name email")
    .populate("updatedBy", "name email");

// =====================================================
// CREATE WALK-IN TARIFF
// POST /api/walk-in-tariffs
// =====================================================

export const createWalkInTariff = async (req, res) => {
  try {
    const data = await buildTariffData(req.body);

    await rejectConflict(data);

    const tariff = await WalkInTariff.create({
      ...data,
      isActive: true,
      createdBy: req.user._id,
    });

    await tariff.populate(
      "courier",
      "courierCode courierName shortName logo isActive"
    );

    return res.status(201).json({
      success: true,
      message: "Walk-in tariff created successfully.",
      tariff,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// =====================================================
// GET ALL WALK-IN TARIFFS
// GET /api/walk-in-tariffs
// =====================================================

export const getWalkInTariffs = async (req, res) => {
  try {
    const {
      search = "",
      courier = "",
      shipmentType = "",
      mode = "",
      status = "ALL",
    } = req.query;

    const query = {};

    if (search && String(search).trim()) {
      const safeSearch = String(search)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      query.$or = [
        { tariffName: { $regex: safeSearch, $options: "i" } },
        { destination: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (courier) {
      if (!isObjectId(courier)) {
        fail(400, "Invalid courier filter.");
      }

      query.courier = courier;
    }

    if (shipmentType) {
      const type = normalize(shipmentType);

      if (!SHIPMENT_TYPES.includes(type)) {
        fail(400, "Invalid shipment type filter.");
      }

      query.shipmentType = type;
    }

    if (mode) {
      const selectedMode = normalize(mode);

      if (!MODES.includes(selectedMode)) {
        fail(400, "Invalid mode filter.");
      }

      query.mode = selectedMode;
    }

    const selectedStatus = normalize(status);

    if (selectedStatus === "ACTIVE") {
      query.isActive = true;
    } else if (selectedStatus === "INACTIVE") {
      query.isActive = false;
    } else if (selectedStatus !== "ALL") {
      fail(400, "Invalid status filter.");
    }

    const tariffs = await populateTariff(
      WalkInTariff.find(query)
    ).sort({
      destination: 1,
      shipmentType: 1,
      mode: 1,
      startingWeight: 1,
      effectiveFrom: -1,
    });

    return res.status(200).json({
      success: true,
      count: tariffs.length,
      tariffs,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// =====================================================
// GET SINGLE TARIFF
// GET /api/walk-in-tariffs/:id
// =====================================================

export const getWalkInTariffById = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      fail(400, "Invalid tariff ID.");
    }

    const tariff = await populateTariff(
      WalkInTariff.findById(req.params.id)
    );

    if (!tariff) {
      fail(404, "Walk-in tariff not found.");
    }

    return res.status(200).json({
      success: true,
      tariff,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// =====================================================
// UPDATE WALK-IN TARIFF
// PUT /api/walk-in-tariffs/:id
// =====================================================

export const updateWalkInTariff = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      fail(400, "Invalid tariff ID.");
    }

    const tariff = await WalkInTariff.findById(req.params.id);

    if (!tariff) {
      fail(404, "Walk-in tariff not found.");
    }

    const data = await buildTariffData(req.body, tariff);

    // Only active tariffs participate in active-range conflicts.
    if (tariff.isActive) {
      await rejectConflict(data, tariff._id);
    }

    Object.assign(tariff, data);

    tariff.updatedBy = req.user._id;

    await tariff.save();

    await tariff.populate(
      "courier",
      "courierCode courierName shortName logo isActive"
    );

    return res.status(200).json({
      success: true,
      message: "Walk-in tariff updated successfully.",
      tariff,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// =====================================================
// ACTIVATE / DEACTIVATE TARIFF
// PATCH /api/walk-in-tariffs/:id/status
// =====================================================

export const updateWalkInTariffStatus = async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) {
      fail(400, "Invalid tariff ID.");
    }

    if (typeof req.body.isActive !== "boolean") {
      fail(400, "isActive must be true or false.");
    }

    const tariff = await WalkInTariff.findById(req.params.id);

    if (!tariff) {
      fail(404, "Walk-in tariff not found.");
    }

    const nextStatus = req.body.isActive;

    if (nextStatus) {
      // Revalidate all fields and courier status before activation.
      const data = await buildTariffData({}, tariff);

      await rejectConflict(data, tariff._id);
    }

    tariff.isActive = nextStatus;
    tariff.updatedBy = req.user._id;

    await tariff.save();

    return res.status(200).json({
      success: true,
      message: nextStatus
        ? "Walk-in tariff activated successfully."
        : "Walk-in tariff deactivated successfully.",
      tariff,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

/*
 * WALK-IN TARIFF CALCULATION
 *
 * Add this below your existing service functions.
 *
 * Uses existing imports:
 * mongoose
 * WalkInTariff
 * Courier
 */

export const calculateTariff = async ({
  courier,
  destination,
  shipmentType,
  mode,
  shipmentWeight,
  bookingDate,
}) => {
  const createError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
  };

  const normalizeText = (value) =>
    String(value ?? "").trim().toUpperCase();

  const courierId = String(courier ?? "").trim();
  const selectedDestination = normalizeText(destination);
  const selectedShipmentType = normalizeText(shipmentType);
  const selectedMode = normalizeText(mode);

  // 1. Validate courier
  if (!mongoose.isValidObjectId(courierId)) {
    throw createError(400, "Valid courier ID is required.");
  }

  // 2. Validate destination
  if (!selectedDestination) {
    throw createError(400, "Destination is required.");
  }

  // 3. Validate shipment type
  if (
    !["DOCUMENT", "NON_DOCUMENT", "PARCEL"].includes(
      selectedShipmentType
    )
  ) {
    throw createError(400, "Invalid shipment type.");
  }

  // 4. Validate shipment mode
  if (!["AIR", "SURFACE"].includes(selectedMode)) {
    throw createError(400, "Invalid shipment mode.");
  }

  // 5. Validate weight in grams
  const weight = Number(shipmentWeight);

  if (
    shipmentWeight === undefined ||
    shipmentWeight === null ||
    shipmentWeight === "" ||
    typeof shipmentWeight === "boolean" ||
    !Number.isSafeInteger(weight) ||
    weight < 1
  ) {
    throw createError(
      400,
      "Shipment weight must be a positive whole number in grams."
    );
  }

  // 6. Validate booking date
  let calculationDate = new Date();

  if (bookingDate !== undefined && bookingDate !== null) {
    calculationDate = new Date(bookingDate);

    if (Number.isNaN(calculationDate.getTime())) {
      throw createError(400, "Invalid booking date.");
    }
  }

  // Use UTC calendar date for effective-date matching
  const dateOnly = new Date(
    Date.UTC(
      calculationDate.getUTCFullYear(),
      calculationDate.getUTCMonth(),
      calculationDate.getUTCDate()
    )
  );

  // 7. Verify courier
  const selectedCourier = await Courier.findById(courierId);

  if (!selectedCourier) {
    throw createError(404, "Courier not found.");
  }

  if (selectedCourier.isActive === false) {
    throw createError(400, "Selected courier is inactive.");
  }

  // 8. Find matching active tariff
  const tariff = await WalkInTariff.findOne({
    courier: courierId,
    destination: selectedDestination,
    shipmentType: selectedShipmentType,
    mode: selectedMode,
    isActive: true,
    startingWeight: { $lte: weight },
    endingWeight: { $gte: weight },
    effectiveFrom: { $lte: dateOnly },
    $or: [
      { effectiveTo: null },
      { effectiveTo: { $exists: false } },
      { effectiveTo: { $gte: dateOnly } },
    ],
  }).sort({
    effectiveFrom: -1,
    startingWeight: 1,
  });

  if (!tariff) {
    throw createError(
      404,
      "No active tariff found for the selected courier, " +
        "destination, shipment type, mode and weight."
    );
  }

  // 9. Calculate charges
  const roundMoney = (value) =>
    Math.round((value + Number.EPSILON) * 100) / 100;

  const baseRate = Number(tariff.baseRate || 0);
  const minimumCharge = Number(tariff.minimumCharge || 0);

  // Freight cannot be below the configured minimum
  const freightCharge = roundMoney(
    Math.max(baseRate, minimumCharge)
  );

  const fuelSurchargePercent = Number(
    tariff.fuelSurchargePercent || 0
  );

  const gstPercent = Number(tariff.gstPercent || 0);

  const fuelSurcharge = roundMoney(
    (freightCharge * fuelSurchargePercent) / 100
  );

  const taxableAmount = roundMoney(
    freightCharge + fuelSurcharge
  );

  const gstAmount = roundMoney(
    (taxableAmount * gstPercent) / 100
  );

  const totalAmount = roundMoney(
    taxableAmount + gstAmount
  );

  // 10. Return structured result
  return {
    shipment: {
      courier: selectedCourier._id,
      courierName:
        selectedCourier.courierName ||
        selectedCourier.name ||
        "",
      destination: selectedDestination,
      shipmentType: selectedShipmentType,
      mode: selectedMode,
      shipmentWeight: weight,
      bookingDate: dateOnly.toISOString().slice(0, 10),
    },

    tariff: {
      _id: tariff._id,
      tariffName: tariff.tariffName,
      startingWeight: tariff.startingWeight,
      endingWeight: tariff.endingWeight,
      effectiveFrom: tariff.effectiveFrom,
      effectiveTo: tariff.effectiveTo,
    },

    charges: {
      baseRate,
      minimumCharge,
      freightCharge,
      fuelSurchargePercent,
      fuelSurcharge,
      taxableAmount,
      gstPercent,
      gstAmount,
      otherCharges: 0,
      totalAmount,
    },
  };
};
