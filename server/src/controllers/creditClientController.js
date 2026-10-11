
import CreditClient from "../models/CreditClient.js";

const allowedFields = [
  "clientCode",
  "companyName",
  "contactPerson",
  "mobile",
  "email",
  "gstin",
  "pan",
  "billingAddress",
  "city",
  "state",
  "pincode",
  "creditLimit",
  "creditDays",
  "status",
  "remarks",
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

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Client code already exists.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid client ID.",
    });
  }

  console.error("Credit Client Error:", error);

  return res.status(500).json({
    success: false,
    message: "Server error.",
  });
};

// GET ALL
export const getCreditClients = async (req, res) => {
  try {
    const clients = await CreditClient.find()
      .sort({ companyName: 1 })
      .lean();

    res.json({
      success: true,
      count: clients.length,
      clients,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// GET ONE
export const getCreditClientById = async (req, res) => {
  try {
    const client = await CreditClient.findById(req.params.id);

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Credit client not found.",
      });
    }

    res.json({ success: true, client });
  } catch (error) {
    handleError(res, error);
  }
};

// CREATE
export const createCreditClient = async (req, res) => {
  try {
    const data = pickFields(req.body);

    const client = await CreditClient.create(data);

    res.status(201).json({
      success: true,
      message: "Credit client created successfully.",
      client,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// UPDATE
export const updateCreditClient = async (req, res) => {
  try {
    const data = pickFields(req.body);

    // Client code is permanent once created.
    delete data.clientCode;

    const client = await CreditClient.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Credit client not found.",
      });
    }

    res.json({
      success: true,
      message: "Credit client updated successfully.",
      client,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// ACTIVATE / DEACTIVATE
export const updateCreditClientStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["ACTIVE", "INACTIVE"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid client status.",
      });
    }

    const client = await CreditClient.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Credit client not found.",
      });
    }

    res.json({
      success: true,
      message: `Client ${status.toLowerCase()} successfully.`,
      client,
    });
  } catch (error) {
    handleError(res, error);
  }
};
