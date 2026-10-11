
import mongoose from "mongoose";
import ClientAWB from "../models/ClientAWB.js";
import CreditClient from "../models/CreditClient.js";

const validId = (id) => mongoose.isValidObjectId(id);

const sendError = (res, error) => {
  console.error("Client AWB Error:", error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This AWB is already allocated.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  return res.status(500).json({
    success: false,
    message: "Server error while processing Client AWB.",
  });
};

// GET CLIENT AWB REGISTER
export const getClientAWBs = async (req, res) => {
  try {
    const { client, courier, status, search } = req.query;

    const filter = {};

    if (client) {
      if (!validId(client)) {
        return res.status(400).json({
          success: false,
          message: "Invalid client ID.",
        });
      }
      filter.client = client;
    }

    if (courier) {
      if (!validId(courier)) {
        return res.status(400).json({
          success: false,
          message: "Invalid courier ID.",
        });
      }
      filter.courier = courier;
    }

    if (status && status !== "ALL") {
      if (!["AVAILABLE", "USED", "CANCELLED"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status filter.",
        });
      }
      filter.status = status;
    }

    if (search) {
      const safeSearch = String(search).replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.awbNumber = {
        $regex: safeSearch,
        $options: "i",
      };
    }

    const awbs = await ClientAWB.find(filter)
      .populate("client", "clientCode companyName status")
      .populate("courier", "courierName name status")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: awbs.length,
      awbs,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// ALLOCATE AWBs TO CLIENT
export const allocateClientAWBs = async (req, res) => {
  try {
    const { client, courier, awbNumbers, remarks = "" } = req.body;

    if (!validId(client) || !validId(courier)) {
      return res.status(400).json({
        success: false,
        message: "Valid client and courier are required.",
      });
    }

    if (!Array.isArray(awbNumbers) || awbNumbers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one AWB number.",
      });
    }

    const normalized = awbNumbers.map((awb) =>
      String(awb).trim().toUpperCase()
    );

    if (
      normalized.some((awb) => !awb) ||
      new Set(normalized).size !== normalized.length
    ) {
      return res.status(400).json({
        success: false,
        message: "AWB numbers must be non-empty and unique.",
      });
    }

    const activeClient = await CreditClient.findOne({
      _id: client,
      status: "ACTIVE",
    });

    if (!activeClient) {
      return res.status(400).json({
        success: false,
        message: "Select an active credit client.",
      });
    }

    const existing = await ClientAWB.find({
      courier,
      awbNumber: { $in: normalized },
    }).select("awbNumber");

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message:
          "One or more AWBs are already allocated: " +
          existing.map((item) => item.awbNumber).join(", "),
      });
    }

    const documents = normalized.map((awbNumber) => ({
      client,
      courier,
      awbNumber,
      remarks: String(remarks).trim(),
      status: "AVAILABLE",
    }));

    const created = await ClientAWB.insertMany(documents, {
      ordered: true,
    });

    return res.status(201).json({
      success: true,
      message: `${created.length} AWB(s) allocated successfully.`,
      count: created.length,
      awbs: created,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// GET AVAILABLE AWBs FOR A CLIENT
export const getAvailableClientAWBs = async (req, res) => {
  try {
    const { client, courier } = req.query;

    if (!validId(client) || !validId(courier)) {
      return res.status(400).json({
        success: false,
        message: "Valid client and courier are required.",
      });
    }

    const awbs = await ClientAWB.find({
      client,
      courier,
      status: "AVAILABLE",
    })
      .select("_id awbNumber client courier")
      .sort({ awbNumber: 1 })
      .lean();

    return res.json({
      success: true,
      count: awbs.length,
      awbs,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

// CANCEL UNUSED AWB ALLOCATION
export const cancelClientAWB = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid AWB allocation ID.",
      });
    }

    const awb = await ClientAWB.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "AVAILABLE",
      },
      {
        $set: {
          status: "CANCELLED",
        },
      },
      { new: true }
    );

    if (!awb) {
      return res.status(409).json({
        success: false,
        message:
          "AWB not found or cannot be cancelled because it is not available.",
      });
    }

    return res.json({
      success: true,
      message: "AWB allocation cancelled successfully.",
      awb,
    });
  } catch (error) {
    return sendError(res, error);
  }
};
