import { claimShipmentAWB, releaseShipmentAWB } from "../services/shipmentAWB.js";
import { bookingNotifications } from "../services/bookingNotifications.js";

import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import CreditBooking from "../models/CreditBooking.js";
import CreditClient from "../models/CreditClient.js";
import ClientAWB from "../models/ClientAWB.js";
import ReceiverMaster from "../models/ReceiverMaster.js";
import Courier from "../models/Courier.js";

import { getCreditBookingCharges } from "../services/creditTariffService.js";

const normalize = (value) =>
  String(value || "").trim().toUpperCase();

const errorWithStatus = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const bookingNumber = () => {
  const now = new Date();

  const date =
    now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0");

  return `CRB-${date}-${randomUUID()
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase()}`;
};

const validateParty = (party, title) => {
  if (!party.name || !party.address || !party.city) {
    return `${title} name, address and city are required.`;
  }

  if (!/^\d{10}$/.test(String(party.mobile || ""))) {
    return `${title} mobile must contain 10 digits.`;
  }

  if (!/^\d{6}$/.test(String(party.pincode || ""))) {
    return `${title} pincode must contain 6 digits.`;
  }

  return null;
};

// GET CREDIT BOOKINGS
export const getCreditBookings = async (req, res) => {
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

    const bookings = await CreditBooking.find(filter)
      .populate("client", "clientCode companyName")
      .populate("courier", "courierName name")
      .sort({ bookingDate: -1 })
      .lean();

    return res.json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error("Get Credit Bookings:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load credit bookings.",
    });
  }
};


export const getCreditBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await CreditBooking.findById(id)
      .populate("client", "clientCode companyName gstin")
      .populate("courier", "courierName name")
      .lean();

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Credit Booking not found.",
      });
    }

    return res.json({
      success: true,
      booking,
    });
  } catch (error) {
    console.error("Get Credit Booking:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch credit booking.",
    });
  }
};

// CREATE CREDIT BOOKING - NO MONGODB TRANSACTION
export const createCreditBooking = async (req, res, importReference) => {
  const {
    client,
    courier,
    awbMode = "AUTO",
    clientAWB,
    awbNumber,
    receiverId,
    receiverAddressId,
    destination,
    shipmentType,
    mode,
    weightGrams,
    pieces = 1,
    contents = "",
    declaredValue = 0,
    remarks = "",
  } = req.body;

  // Each attempt gets a unique claim token.
  const claimToken = randomUUID();

  let claimedAWB = null;
  let booking = null;
  let sharedClaim = null;

  try {
    // 1. VALIDATE IDs
    if (
      !mongoose.isValidObjectId(client) ||
      !mongoose.isValidObjectId(courier) ||
      !mongoose.isValidObjectId(receiverId) ||
      !mongoose.isValidObjectId(receiverAddressId)
    ) {
      throw errorWithStatus(
        "Valid client, courier and receiver are required."
      );
    }

    if (!["AUTO", "MANUAL"].includes(awbMode)) {
      throw errorWithStatus("Invalid AWB allocation mode.");
    }

    if (
      awbMode === "MANUAL" &&
      !mongoose.isValidObjectId(clientAWB) && !normalize(awbNumber)
    ) {
      throw errorWithStatus(
        "Select a valid AWB for manual allocation."
      );
    }

    const weight = Number(weightGrams);
    const pieceCount = Number(pieces);
    const declared = Number(declaredValue);

    if (
      !Number.isFinite(weight) ||
      weight <= 0 ||
      !Number.isInteger(pieceCount) ||
      pieceCount <= 0 ||
      !Number.isFinite(declared) ||
      declared < 0
    ) {
      throw errorWithStatus(
        "Invalid weight, pieces or declared value."
      );
    }

    const normalizedDestination = normalize(destination);
    const normalizedType = normalize(shipmentType);
    const normalizedMode = normalize(mode);

    if (
      !normalizedDestination ||
      !normalizedType ||
      !normalizedMode
    ) {
      throw errorWithStatus(
        "Destination, shipment type and mode are required."
      );
    }

    // 2. FETCH CREDIT CLIENT AS SENDER
    const creditClient = await CreditClient.findOne({
      _id: client,
      status: "ACTIVE",
    }).lean();

    if (!creditClient) {
      throw errorWithStatus("Active Credit Client not found.");
    }

    const sender = {
      name: String(creditClient.companyName || "").trim(),
      mobile: String(creditClient.mobile || "").trim(),
      email: String(creditClient.email || "").trim(),
      address: String(
        creditClient.billingAddress || ""
      ).trim(),
      city: String(creditClient.city || "").trim(),
      state: String(creditClient.state || "").trim(),
      pincode: String(creditClient.pincode || "").trim(),
    };

    const senderError = validateParty(sender, "Sender");

    if (senderError) {
      throw errorWithStatus(
        `Credit Client Master: ${senderError}`
      );
    }

    // 3. VERIFY COURIER
    const courierRecord = await Courier.findById(
      courier
    ).lean();

    if (!courierRecord) {
      throw errorWithStatus("Courier not found.");
    }

    // 4. FETCH RECEIVER
    const receiverRecord = await ReceiverMaster.findOne({
      _id: receiverId,
      status: "ACTIVE",
    });

    if (!receiverRecord) {
      throw errorWithStatus("Receiver not found.");
    }

    const address = receiverRecord.addresses.id(
      receiverAddressId
    );

    if (!address) {
      throw errorWithStatus(
        "Selected receiver address not found."
      );
    }

    const receiver = {
      name: String(receiverRecord.receiverName || "").trim(),
      mobile: String(receiverRecord.mobile || "").trim(),
      email: String(receiverRecord.email || "").trim(),
      address: String(address.address || "").trim(),
      city: String(address.city || "").trim(),
      state: String(address.state || "").trim(),
      pincode: String(address.pincode || "").trim(),
    };

    const receiverError = validateParty(
      receiver,
      "Receiver"
    );

    if (receiverError) {
      throw errorWithStatus(receiverError);
    }

    // 5. CALCULATE TARIFF
    const calculated = await getCreditBookingCharges({
      client,
      courier,
      destination: normalizedDestination,
      shipmentType: normalizedType,
      mode: normalizedMode,
      shipmentWeight: weight,
    });

    // 6. ATOMIC AWB CLAIM
    const awbFilter = {
      client,
      courier,
      status: "AVAILABLE",
    };

    if (awbMode === "MANUAL") {
      if (clientAWB) {
        awbFilter._id = clientAWB;
      } else {
        awbFilter.awbNumber = normalize(awbNumber);
      }
    }

    claimedAWB = await ClientAWB.findOneAndUpdate(
  awbFilter,
  {
    $set: {
      status: "USED",
      bookingId: null,
      claimToken,
      claimedAt: new Date(),
    },
  },
  {
    returnDocument: "after",
    sort: { createdAt: 1, _id: 1 },
    runValidators: true,
  }
);

    if (!claimedAWB) {
      throw errorWithStatus(
        awbMode === "MANUAL"
          ? "Selected AWB is no longer available."
          : "No available AWB for this client and courier.",
        409
      );
    }

    // 7. SAVE BOOKING
    sharedClaim = await claimShipmentAWB(courier, claimedAWB.awbNumber, claimToken);
    booking = await CreditBooking.create({
      bookingNumber: bookingNumber(),
      notifications: bookingNotifications(sender, receiver, req.body.whatsappConsent),
      importReference: typeof importReference === "string" ? importReference : undefined,
      client,
      courier,
      awbMode,
      clientAWB: claimedAWB._id,
      awbNumber: claimedAWB.awbNumber,
      sender,
      receiver,
      receiverMaster: receiverRecord._id,
      receiverAddressId: address._id,
      destination: normalizedDestination,
      shipmentType: normalizedType,
      mode: normalizedMode,
      weightGrams: weight,
      pieces: pieceCount,
      contents: String(contents).trim(),
      declaredValue: declared,
      tariff: calculated.tariffId,
      charges: calculated.charges,
      paymentMode: "CREDIT",
      bookingStatus: "BOOKED",
      remarks: String(remarks).trim(),
    });

    // 8. LINK AWB TO BOOKING
    const linkResult = await ClientAWB.updateOne(
      {
        _id: claimedAWB._id,
        claimToken,
        status: "USED",
      },
      {
        $set: { bookingId: booking._id },
        $unset: {
          claimToken: "",
          claimedAt: "",
        },
      }
    );

    if (linkResult.matchedCount !== 1) {
      console.error(
        "AWB link incomplete:",
        booking._id,
        claimedAWB._id
      );

      return res.status(503).json({
        success: false,
        message:
          "Booking saved but AWB linking needs reconciliation. " +
          "Do not submit again. Contact administrator.",
        bookingNumber: booking.bookingNumber,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Credit Booking created successfully.",
      booking: { ...booking.toObject(), notifications: undefined },
    });
  } catch (error) {
    console.error("Create Credit Booking:", error);

    // Release only our own claim if booking was NOT saved.
    if (claimedAWB && !booking) {
      try {
        const existingBooking = await CreditBooking.findOne({
          clientAWB: claimedAWB._id,
        }).select("_id");

        if (!existingBooking) {
          await releaseShipmentAWB(sharedClaim, claimToken);
          await ClientAWB.updateOne(
            {
              _id: claimedAWB._id,
              claimToken,
              status: "USED",
              bookingId: null,
            },
            {
              $set: { status: "AVAILABLE" },
              $unset: {
                claimToken: "",
                claimedAt: "",
              },
            }
          );
        }
      } catch (cleanupError) {
        console.error(
          "AWB cleanup requires reconciliation:",
          cleanupError
        );
      }
    }

    const status =
      error.statusCode ||
      (error.code === 11000 ? 409 : 500);

    return res.status(status).json({
      success: false,
      message:
        status === 500
          ? "Unable to create credit booking."
          : error.message,
    });
  }
};
