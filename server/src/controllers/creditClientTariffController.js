
import mongoose from "mongoose";
import CreditClient from "../models/CreditClient.js";
import CreditClientTariff from "../models/CreditClientTariff.js";

const allowedFields = [
  "client",
  "courier",
  "destination",
  "shipmentType",
  "mode",
  "minWeight",
  "maxWeight",
  "rate",
  "additionalWeight",
  "additionalRate",
  "fuelSurchargePercent",
  "gstPercent",
  "status",
];

const pickFields = (body) => {
  const data = {};

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      data[field] = body[field];
    }
  }

  return data;
};

const normalize = (data) => {
  for (const key of ["destination", "shipmentType", "mode"]) {
    if (typeof data[key] === "string") {
      data[key] = data[key].trim().toUpperCase();
    }
  }

  return data;
};

const numericFields = [
  "minWeight",
  "maxWeight",
  "rate",
  "additionalWeight",
  "additionalRate",
  "fuelSurchargePercent",
  "gstPercent",
];

const validateTariff = (data) => {
  if (
    !mongoose.isValidObjectId(data.client) ||
    !mongoose.isValidObjectId(data.courier)
  ) {
    return "A valid client and courier are required.";
  }

  for (const key of ["destination", "shipmentType", "mode"]) {
    if (!data[key]) return `${key} is required.`;
  }

  for (const key of numericFields) {
    const number = Number(data[key] ?? 0);

    if (!Number.isFinite(number) || number < 0) {
      return `${key} must be a non-negative number.`;
    }

    data[key] = number;
  }

  if (data.maxWeight < data.minWeight) {
    return "Maximum weight must be greater than minimum weight.";
  }

  if (
    data.status &&
    !["ACTIVE", "INACTIVE"].includes(data.status)
  ) {
    return "Invalid tariff status.";
  }

  return null;
};

const handleError = (res, error) => {
  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Credit Tariff Error:", error);

  return res.status(500).json({
    success: false,
    message: "Server error.",
  });
};

// GET ALL
export const getCreditClientTariffs = async (req, res) => {
  try {
    const filter = {};

    if (req.query.client) {
      if (!mongoose.isValidObjectId(req.query.client)) {
        return res.status(400).json({
          success: false,
          message: "Invalid client ID.",
        });
      }

      filter.client = req.query.client;
    }

    const tariffs = await CreditClientTariff.find(filter)
      .populate("client", "clientCode companyName status")
      .populate("courier", "courierName name status")
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      count: tariffs.length,
      tariffs,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// CREATE
export const createCreditClientTariff = async (req, res) => {
  try {
    const data = normalize(pickFields(req.body));

    const validationError = validateTariff(data);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const client = await CreditClient.findById(data.client);

    if (!client || client.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Select an active credit client.",
      });
    }

    // Prevent overlapping slabs for the same tariff combination.
    const overlapping = await CreditClientTariff.findOne({
      client: data.client,
      courier: data.courier,
      destination: data.destination,
      shipmentType: data.shipmentType,
      mode: data.mode,
      status: "ACTIVE",
      minWeight: { $lte: data.maxWeight },
      maxWeight: { $gte: data.minWeight },
    });

    if (overlapping && data.status !== "INACTIVE") {
      return res.status(409).json({
        success: false,
        message:
          "An active tariff already exists with an overlapping weight slab.",
      });
    }

    const tariff = await CreditClientTariff.create(data);

    res.status(201).json({
      success: true,
      message: "Client tariff created successfully.",
      tariff,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// UPDATE
export const updateCreditClientTariff = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tariff ID.",
      });
    }

    const existing = await CreditClientTariff.findById(
      req.params.id
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Client tariff not found.",
      });
    }

    const changes = normalize(pickFields(req.body));

    const data = {
      ...existing.toObject(),
      ...changes,
    };

    const validationError = validateTariff(data);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (data.status === "ACTIVE") {
      const overlapping = await CreditClientTariff.findOne({
        _id: { $ne: existing._id },
        client: data.client,
        courier: data.courier,
        destination: data.destination,
        shipmentType: data.shipmentType,
        mode: data.mode,
        status: "ACTIVE",
        minWeight: { $lte: data.maxWeight },
        maxWeight: { $gte: data.minWeight },
      });

      if (overlapping) {
        return res.status(409).json({
          success: false,
          message:
            "Another active tariff overlaps this weight slab.",
        });
      }
    }

    const tariff = await CreditClientTariff.findByIdAndUpdate(
      req.params.id,
      { $set: changes },
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: "Client tariff updated successfully.",
      tariff,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// UPDATE STATUS
export const updateCreditClientTariffStatus = async (
  req,
  res
) => {
  try {
    const { status } = req.body;

    if (!["ACTIVE", "INACTIVE"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status.",
      });
    }

    const tariff = await CreditClientTariff.findById(
      req.params.id
    );

    if (!tariff) {
      return res.status(404).json({
        success: false,
        message: "Tariff not found.",
      });
    }

    if (status === "ACTIVE") {
      const overlapping = await CreditClientTariff.findOne({
        _id: { $ne: tariff._id },
        client: tariff.client,
        courier: tariff.courier,
        destination: tariff.destination,
        shipmentType: tariff.shipmentType,
        mode: tariff.mode,
        status: "ACTIVE",
        minWeight: { $lte: tariff.maxWeight },
        maxWeight: { $gte: tariff.minWeight },
      });

      if (overlapping) {
        return res.status(409).json({
          success: false,
          message: "An overlapping active tariff already exists.",
        });
      }
    }

    tariff.status = status;
    await tariff.save();

    res.json({
      success: true,
      message: `Tariff ${status.toLowerCase()} successfully.`,
      tariff,
    });
  } catch (error) {
    handleError(res, error);
  }
};
