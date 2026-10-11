
import ReceiverMaster from "../models/ReceiverMaster.js";

const validMobile = (v) => /^\d{10}$/.test(String(v || ""));

const cleanAddress = (a = {}) => ({
  address: String(a.address || "").trim(),
  city: String(a.city || "").trim(),
  state: String(a.state || "").trim(),
  pincode: String(a.pincode || "").trim(),
  landmark: String(a.landmark || "").trim(),
});

const addressError = (a) => {
  if (!a.address || !a.city) return "Address and city are required.";
  if (!/^\d{6}$/.test(a.pincode)) return "Invalid 6-digit pincode.";
  return null;
};

export const getReceivers = async (req, res) => {
  try {
    const receivers = await ReceiverMaster.find()
      .sort({ receiverName: 1 })
      .lean();

    res.json({ success: true, count: receivers.length, receivers });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to load receivers.",
    });
  }
};

export const getReceiverByMobile = async (req, res) => {
  try {
    const { mobile } = req.params;

    if (!validMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit mobile number.",
      });
    }

    const receiver = await ReceiverMaster.findOne({
      mobile,
      status: "ACTIVE",
    }).lean();

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found.",
      });
    }

    res.json({ success: true, receiver });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Receiver lookup failed.",
    });
  }
};

export const createReceiver = async (req, res) => {
  try {
    const {
      receiverName,
      mobile,
      email = "",
      address,
    } = req.body;

    const name = String(receiverName || "").trim();
    const clean = cleanAddress(address);

    if (!name || !validMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Valid receiver name and mobile are required.",
      });
    }

    const error = addressError(clean);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }

    const receiver = await ReceiverMaster.create({
      receiverName: name,
      mobile,
      email: String(email).trim(),
      addresses: [{ ...clean, isDefault: true }],
    });

    res.status(201).json({
      success: true,
      message: "Receiver registered successfully.",
      receiver,
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "Receiver mobile already registered."
          : "Unable to register receiver.",
    });
  }
};

export const addReceiverAddress = async (req, res) => {
  try {
    const { mobile } = req.params;
    const clean = cleanAddress(req.body);

    if (!validMobile(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number.",
      });
    }

    const error = addressError(clean);
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }

    const receiver = await ReceiverMaster.findOne({
      mobile,
      status: "ACTIVE",
    });

    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: "Receiver not found.",
      });
    }

    const duplicate = receiver.addresses.some(
      (a) =>
        a.address.toLowerCase() === clean.address.toLowerCase() &&
        a.pincode === clean.pincode
    );

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Address already registered.",
      });
    }

    const makeDefault = req.body.isDefault === true;

    if (makeDefault) {
      receiver.addresses.forEach((a) => {
        a.isDefault = false;
      });
    }

    receiver.addresses.push({
      ...clean,
      isDefault: makeDefault,
    });

    await receiver.save();

    res.json({
      success: true,
      message: "Receiver address added successfully.",
      receiver,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to add receiver address.",
    });
  }
};
