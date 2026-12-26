import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import CreditBooking from "../models/CreditBooking.js";

const claimSchema = new mongoose.Schema({
  _id: String,
  token: { type: String, required: true },
}, { timestamps: true });
const ShipmentAWB = mongoose.model("ShipmentAWB", claimSchema);

export async function claimShipmentAWB(courier, awbNumber, token) {
  const number = String(awbNumber).trim().toUpperCase();
  const key = String(courier) + ":" + number;
  const conflict = () => Object.assign(new Error("This AWB is already booked for this courier."), {
    status: 409, statusCode: 409,
  });
  try {
    await ShipmentAWB.create({ _id: key, token });
  } catch (error) {
    if (error.code === 11000) throw conflict();
    throw error;
  }
  try {
    // Bookings created before the common claim collection still own their AWB.
    const historical = await Promise.all([Booking.exists({ courier, awbNumber: number }),
      CreditBooking.exists({ courier, awbNumber: number })]);
    if (historical.some(Boolean)) throw conflict();
    return key;
  } catch (error) {
    await releaseShipmentAWB(key, token);
    throw error;
  }
}

export async function releaseShipmentAWB(key, token) {
  if (key) await ShipmentAWB.deleteOne({ _id: key, token });
}
