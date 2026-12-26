
import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";

import {
  getCreditBookings,
  getCreditBookingById,
  createCreditBooking,
} from "../controllers/creditBookingController.js";

const router = express.Router();

router.use(protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER"));

router.get("/", getCreditBookings);
router.get("/:id", getCreditBookingById);
router.post("/", createCreditBooking);

export default router;
