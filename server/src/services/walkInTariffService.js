
import mongoose from "mongoose";
import WalkInTariff from "../models/WalkInTariff.js";
import Courier from "../models/Courier.js";

// =====================================================
// HELPERS
// =====================================================

const normalize = (value) =>
  String(value ?? "").trim().toUpperCase();

const roundMoney = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const serviceError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

// =====================================================
// CALCULATE WALK-IN TARIFF
// Reusable for Calculator and Booking
// =====================================================

export const calculateTariff = async ({
  courier,
  destination,
  shipmentType,
  mode,
  shipmentWeight,
  bookingDate,
}) => {
  // 1. Validate courier

  if (
    typeof courier !== "string" ||
    !mongoose.Types.ObjectId.isValid(courier)
  ) {
    throw serviceError(
      400,
      "Valid courier ID is required."
    );
  }

  if (
    typeof destination !== "string" ||
    !destination.trim()
  ) {
    throw serviceError(
      400,
      "Destination is required."
    );
  }

  const normalizedDestination = normalize(destination);
  const normalizedShipmentType = normalize(shipmentType);
  const normalizedMode = normalize(mode);

  if (
    !["DOCUMENT", "NON_DOCUMENT", "PARCEL"].includes(
      normalizedShipmentType
    )
  ) {
    throw serviceError(400, "Invalid shipment type.");
  }

  if (!["AIR", "SURFACE"].includes(normalizedMode)) {
    throw serviceError(
      400,
      "Mode must be AIR or SURFACE."
    );
  }

  const weight = Number(shipmentWeight);

  if (
    shipmentWeight === undefined ||
    shipmentWeight === null ||
    shipmentWeight === "" ||
    typeof shipmentWeight === "boolean" ||
    !Number.isSafeInteger(weight) ||
    weight <= 0
  ) {
    throw serviceError(
      400,
      "Shipment weight must be a positive whole number in grams."
    );
  }

  // 2. Validate booking date

  const today = new Date().toISOString().slice(0, 10);
  const dateString = bookingDate || today;

  if (
    typeof dateString !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
  ) {
    throw serviceError(
      400,
      "Booking date must be in YYYY-MM-DD format."
    );
  }

  const date = new Date(
    `${dateString}T00:00:00.000Z`
  );

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateString
  ) {
    throw serviceError(
      400,
      "Invalid booking date."
    );
  }

  // 3. Validate courier

  const courierData = await Courier.findById(courier);

  if (!courierData) {
    throw serviceError(404, "Courier not found.");
  }

  if (courierData.isActive === false) {
    throw serviceError(
      400,
      "Selected courier is inactive."
    );
  }

  // 4. Find matching tariff

  const tariffs = await WalkInTariff.find({
    courier,
    destination: normalizedDestination,
    shipmentType: normalizedShipmentType,
    mode: normalizedMode,
    isActive: true,

    startingWeight: { $lte: weight },
    endingWeight: { $gte: weight },

    effectiveFrom: { $lte: date },

    $or: [
      { effectiveTo: null },
      { effectiveTo: { $gte: date } },
    ],
  })
    .select(
      "tariffName destination shipmentType mode " +
        "startingWeight endingWeight baseRate " +
        "minimumCharge fuelSurchargePercent " +
        "gstPercent effectiveFrom effectiveTo"
    )
    .limit(2);

  if (tariffs.length === 0) {
    throw serviceError(
      404,
      "No active tariff found for this courier, destination, shipment type, mode, weight and booking date."
    );
  }

  if (tariffs.length > 1) {
    throw serviceError(
      409,
      "Multiple tariffs match this shipment. Please correct overlapping tariff records."
    );
  }

  const tariff = tariffs[0];

  // 5. Calculate charges

  const baseRate = Number(tariff.baseRate);
  const minimumCharge = Number(
    tariff.minimumCharge ?? 0
  );
  const fuelPercent = Number(
    tariff.fuelSurchargePercent ?? 0
  );
  const gstPercent = Number(
    tariff.gstPercent ?? 18
  );

  if (
    [baseRate, minimumCharge, fuelPercent, gstPercent].some(
      (value) => !Number.isFinite(value) || value < 0
    )
  ) {
    throw serviceError(
      409,
      "The selected tariff has invalid rate or tax values."
    );
  }

  const freight = roundMoney(
    Math.max(baseRate, minimumCharge)
  );

  const fuelSurcharge = roundMoney(
    (freight * fuelPercent) / 100
  );

  const taxableAmount = roundMoney(
    freight + fuelSurcharge
  );

  const gstAmount = roundMoney(
    (taxableAmount * gstPercent) / 100
  );

  const totalAmount = roundMoney(
    taxableAmount + gstAmount
  );

  // 6. Return calculation

  return {
    shipment: {
      courier: courierData._id,
      courierName: courierData.courierName,
      destination: normalizedDestination,
      shipmentType: normalizedShipmentType,
      mode: normalizedMode,
      shipmentWeight: weight,
      bookingDate: dateString,
    },

    tariff: {
      tariffId: tariff._id,
      tariffName: tariff.tariffName,
      startingWeight: tariff.startingWeight,
      endingWeight: tariff.endingWeight,
      effectiveFrom: tariff.effectiveFrom,
      effectiveTo: tariff.effectiveTo,
    },

    charges: {
      baseRate,
      minimumCharge,
      freight,
      fuelSurchargePercent: fuelPercent,
      fuelSurcharge,
      taxableAmount,
      gstPercent,
      gstAmount,
      totalAmount,
      currency: "INR",
    },
  };
};
