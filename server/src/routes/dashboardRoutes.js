import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import Booking from "../models/Booking.js";
import CreditBooking from "../models/CreditBooking.js";
import CreditClient from "../models/CreditClient.js";
import CourierAWB from "../models/CourierAWB.js";

const router = Router();
const IST_OFFSET = 330 * 60_000;
const DAY = 24 * 60 * 60_000;

router.get("/", protect, async (req, res) => {
  const start = Math.floor((Date.now() + IST_OFFSET) / DAY) * DAY - IST_OFFSET;
  const bookingDate = { $gte: new Date(start), $lt: new Date(start + DAY) };
  const [walkIn, creditBookings, activeClients, availableAWBs] = await Promise.all([
    Booking.aggregate([
      { $match: { bookingDate, status: { $ne: "CANCELLED" } } },
      { $group: { _id: null, count: { $sum: 1 },
        collected: { $sum: { $cond: [
          { $eq: ["$paymentStatus", "PAID"] }, "$charges.totalAmount", 0,
        ] } },
      } },
    ]),
    CreditBooking.countDocuments({ bookingDate, bookingStatus: "BOOKED" }),
    CreditClient.countDocuments({ status: "ACTIVE" }),
    CourierAWB.countDocuments({ status: "AVAILABLE" }),
  ]);
  res.json({ walkInBookings: walkIn[0]?.count ?? 0, creditBookings,
    collected: walkIn[0]?.collected ?? 0, activeClients, availableAWBs });
});

export default router;
