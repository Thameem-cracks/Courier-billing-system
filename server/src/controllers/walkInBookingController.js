import { claimShipmentAWB, releaseShipmentAWB } from "../services/shipmentAWB.js";
import { bookingNotifications } from "../services/bookingNotifications.js";

import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import Booking from "../models/Booking.js";
import CourierAWB from "../models/CourierAWB.js";
import { calculateTariff } from "../services/walkInTariffService.js";

const fail = (status, message) =>
  Object.assign(new Error(message), { status });

const clean = (value) => String(value ?? "").trim();
const normalize = (value) => clean(value).toUpperCase();

const validId = (value) =>
  typeof value === "string" &&
  mongoose.Types.ObjectId.isValid(value);

const validatePerson = (person, label) => {
  if (!person || typeof person !== "object" || Array.isArray(person)) {
    throw fail(400, `${label} details are required.`);
  }

  if (!clean(person.name) || !clean(person.address)) {
    throw fail(400, `${label} name and address are required.`);
  }

  if (!/^[0-9]{10}$/.test(clean(person.mobile))) {
    throw fail(400, `${label} mobile must contain 10 digits.`);
  }

  if (!/^[0-9]{6}$/.test(clean(person.pincode))) {
    throw fail(400, `${label} pincode must contain 6 digits.`);
  }
};

const bookingNumber = () =>
  `WIB-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;

const reservationFields = {
  reservationToken: null,
  reservedAt: null,
};

// =====================================================
// GET SENDER HISTORY
// GET /api/walk-in-bookings/sender-history/:mobile
// =====================================================

export const getSenderHistory = async (req, res) => {
  try {
    const mobile = clean(req.params.mobile);

    if (!/^[0-9]{10}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit sender mobile number.",
      });
    }

    // Query only the fields needed for contact lookup.
    // Fetch recent records in batches so repeated receivers
    // do not prevent finding three distinct receivers.
    const batchSize = 100;
    const maxRecords = 1000;
    let skip = 0;
    let latestSender = null;
    const receivers = [];
    const seenReceivers = new Set();

    while (skip < maxRecords && receivers.length < 3) {
      const bookings = await Booking.find({
        bookingType: "WALK_IN",
        "sender.mobile": mobile,
      })
        .select("sender receiver bookingDate")
        .sort({ bookingDate: -1, _id: -1 })
        .skip(skip)
        .limit(batchSize)
        .lean();

      if (!bookings.length) break;

      for (const booking of bookings) {
        if (!latestSender && booking.sender) {
          latestSender = booking.sender;
        }

        const receiver = booking.receiver;

        if (!receiver?.name || !receiver?.mobile) continue;

        // Keep separate shipping addresses for the same consignee.
        const key = [receiver.mobile, receiver.address, receiver.pincode].map(normalize).join("|");

        if (seenReceivers.has(key)) continue;

        seenReceivers.add(key);

        receivers.push({
          id: String(booking._id),
          name: clean(receiver.name),
          mobile: clean(receiver.mobile),
          email: clean(receiver.email),
          address: clean(receiver.address),
          city: clean(receiver.city),
          state: clean(receiver.state),
          pincode: clean(receiver.pincode),
          lastBookingDate: booking.bookingDate,
        });

        if (receivers.length === 3) break;
      }

      skip += bookings.length;

      if (bookings.length < batchSize) break;
    }

    return res.status(200).json({
      success: true,
      senderFound: Boolean(latestSender),
      sender: latestSender
        ? {
            name: clean(latestSender.name),
            mobile,
            email: clean(latestSender.email),
            address: clean(latestSender.address),
            pincode: clean(latestSender.pincode),
          }
        : null,
      recentReceivers: receivers,
    });
  } catch (error) {
    console.error("Sender History Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve sender booking history.",
    });
  }
};

// =====================================================
// CREATE WALK-IN BOOKING
// POST /api/walk-in-bookings
// =====================================================

export const createWalkInBooking = async (req, res, importReference) => {
  const token = randomUUID();
  let reservedAWB = null;
  let createdBooking = null;
  let sharedClaim = null;

  try {
    const {
      courier,
      awbId,
      sender,
      receiver,
      shipmentType,
      mode,
      weightGrams,
      pieces = 1,
      declaredValue = 0,
      description = "",
      paymentMode = "CASH",
      remarks = "",
    } = req.body;

    if (!validId(courier) || !validId(awbId)) {
      throw fail(400, "Valid courier and AWB IDs are required.");
    }

    validatePerson(sender, "Sender");
    validatePerson(receiver, "Receiver");

    if (!clean(receiver.city)) {
      throw fail(400, "Receiver city is required.");
    }

    const type = normalize(shipmentType);
    const shippingMode = normalize(mode);
    const payMode = normalize(paymentMode);

    if (!["DOCUMENT", "NON_DOCUMENT", "PARCEL"].includes(type)) {
      throw fail(400, "Invalid shipment type.");
    }

    if (!["AIR", "SURFACE"].includes(shippingMode)) {
      throw fail(400, "Invalid shipment mode.");
    }

    if (!["CASH", "UPI", "CARD"].includes(payMode)) {
      throw fail(400, "Invalid payment mode.");
    }

    const weight = Number(weightGrams);
    const quantity = Number(pieces);
    const value = Number(declaredValue);

    if (
      weightGrams === null ||
      weightGrams === "" ||
      typeof weightGrams === "boolean" ||
      !Number.isSafeInteger(weight) ||
      weight <= 0
    ) {
      throw fail(400, "Weight must be a positive whole number in grams.");
    }

    if (
      pieces === null ||
      pieces === "" ||
      typeof pieces === "boolean" ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      throw fail(400, "Pieces must be a positive whole number.");
    }

    if (
      declaredValue === null ||
      declaredValue === "" ||
      typeof declaredValue === "boolean" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      throw fail(400, "Declared value must be a non-negative number.");
    }

    // 1. Calculate tariff on the server.
    const calculated = await calculateTariff({
      courier,
      destination: clean(receiver.city),
      shipmentType: type,
      mode: shippingMode,
      shipmentWeight: weight,
    });

    // 2. Reserve the selected AWB atomically.
    reservedAWB = await CourierAWB.findOneAndUpdate(
      {
        _id: awbId,
        courier,
        status: "AVAILABLE",
        awbType: { $in: ["WALK_IN", "BOTH"] },
        shipmentType: { $in: [type, "ALL"] },
        booking: null,
        reservationToken: null,
      },
      {
        $set: {
          status: "ALLOCATED",
          reservationToken: token,
          reservedAt: new Date(),
          updatedBy: req.user._id,
        },
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!reservedAWB) {
      throw fail(
        409,
        "AWB is unavailable, incompatible or already reserved."
      );
    }

    // 3. Save booking with sender and receiver snapshots.
    sharedClaim = await claimShipmentAWB(courier, reservedAWB.awbNumber, token);
    createdBooking = await Booking.create({
      bookingNumber: bookingNumber(),
      notifications: bookingNotifications(sender, receiver, req.body.whatsappConsent),
      importReference: typeof importReference === "string" ? importReference : undefined,
      bookingType: "WALK_IN",
      courier,
      awb: reservedAWB._id,
      awbNumber: reservedAWB.awbNumber,

      sender: {
        name: clean(sender.name),
        mobile: clean(sender.mobile),
        email: clean(sender.email),
        address: clean(sender.address),
        pincode: clean(sender.pincode),
      },

      receiver: {
        name: clean(receiver.name),
        mobile: clean(receiver.mobile),
        email: clean(receiver.email),
        address: clean(receiver.address),
        city: clean(receiver.city),
        state: clean(receiver.state),
        pincode: clean(receiver.pincode),
      },

      shipmentType: type,
      mode: shippingMode,
      weightGrams: weight,
      pieces: quantity,
      declaredValue: value,
      description: clean(description),

      tariff: calculated.tariff.tariffId,

      charges: {
        baseRate: calculated.charges.freight,
        fuelSurcharge: calculated.charges.fuelSurcharge,
        gstAmount: calculated.charges.gstAmount,
        otherCharges: 0,
        totalAmount: calculated.charges.totalAmount,
      },

      paymentMode: payMode,
      paymentStatus: payMode === "CASH" && req.body.cashReceived === true ? "PAID" : "PENDING",
      status: "BOOKED",
      remarks: clean(remarks),
      createdBy: req.user._id,
    });

    // 4. Finalize the AWB reservation.
    const finalizedAWB = await CourierAWB.findOneAndUpdate(
      {
        _id: reservedAWB._id,
        status: "ALLOCATED",
        reservationToken: token,
        booking: null,
      },
      {
        $set: {
          status: "BOOKED",
          booking: createdBooking._id,
          updatedBy: req.user._id,
          ...reservationFields,
        },
      },
      { new: true, runValidators: true }
    );

    if (!finalizedAWB) {
      throw fail(
        409,
        "Booking saved but AWB finalization requires review."
      );
    }

    return res.status(201).json({
      success: true,
      message: "Walk-in booking created successfully.",
      booking: { ...createdBooking.toObject(), notifications: undefined },
      awb: {
        id: finalizedAWB._id,
        awbNumber: finalizedAWB.awbNumber,
        status: finalizedAWB.status,
      },
    });
  } catch (error) {
    console.error("Walk-in Booking Error:", error);

    if (createdBooking) {
      return res.status(500).json({
        success: false,
        message:
          "Booking may be saved but AWB finalization is incomplete. Do not retry automatically. Contact an administrator.",
        bookingId: createdBooking._id,
        bookingNumber: createdBooking.bookingNumber,
        reconciliationRequired: true,
      });
    }

    if (reservedAWB) {
      try {
        const existing = await Booking.exists({ awb: reservedAWB._id });
        if (existing) {
          return res.status(503).json({ success: false, reconciliationRequired: true,
            message: "Booking requires AWB reconciliation. Open the register before retrying." });
        }
        await releaseShipmentAWB(sharedClaim, token);
        const released = await CourierAWB.updateOne(
          {
            _id: reservedAWB._id,
            status: "ALLOCATED",
            reservationToken: token,
            booking: null,
          },
          {
            $set: {
              status: "AVAILABLE",
              updatedBy: req.user._id,
              ...reservationFields,
            },
          }
        );

        if (released.modifiedCount !== 1) {
          return res.status(500).json({
            success: false,
            message:
              "Booking failed and AWB reservation requires administrator review.",
            reconciliationRequired: true,
          });
        }
      } catch (recoveryError) {
        console.error("AWB Recovery Error:", recoveryError);

        return res.status(500).json({
          success: false,
          message:
            "Booking failed and AWB recovery requires administrator review.",
          reconciliationRequired: true,
        });
      }
    }

    return res.status(error.status || 500).json({
      success: false,
      message: error.status
        ? error.message
        : "Unable to create walk-in booking.",
    });
  }
};

export const getReceiverHistory = async (req, res) => {
  try {
    const mobile = String(req.params.mobile || "").trim();

    if (!/^\d{10}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit receiver mobile number.",
      });
    }

    const booking = await Booking.findOne({
      bookingType: "WALK_IN",
      "receiver.mobile": mobile,
    })
      .select("receiver")
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    if (!booking?.receiver) {
      return res.status(200).json({
        success: true,
        receiverFound: false,
        receiver: null,
      });
    }

    const receiver = booking.receiver;

    return res.status(200).json({
      success: true,
      receiverFound: true,
      receiver: {
        name: String(receiver.name || "").trim(),
        mobile: String(receiver.mobile || "").trim(),
        email: clean(receiver.email),
        address: String(receiver.address || "").trim(),
        city: String(receiver.city || "").trim(),
        state: String(receiver.state || "").trim(),
        pincode: String(receiver.pincode || "").trim(),
      },
    });
  } catch (error) {
    console.error("Receiver Lookup Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve receiver details.",
    });
  }
};

