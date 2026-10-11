
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getCreditBookings,
  getCreditBookingById,
  createCreditBooking,
} from "../controllers/creditBookingController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCreditBookings);
router.get("/:id", getCreditBookingById);
router.post("/", createCreditBooking);

export default router;
