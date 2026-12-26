
import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";

import {
  createWalkInBooking,
  getSenderHistory,
  getReceiverHistory,
} from "../controllers/walkInBookingController.js";

const router = express.Router();

router.use(protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER"));

router.get("/sender-history/:mobile", getSenderHistory);
router.get("/receiver-history/:mobile", getReceiverHistory);

router.post("/", createWalkInBooking);

export default router;
