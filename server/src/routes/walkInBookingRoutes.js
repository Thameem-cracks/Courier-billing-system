
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  createWalkInBooking,
  getSenderHistory,
  getReceiverHistory,
} from "../controllers/walkInBookingController.js";

const router = express.Router();

router.use(protect);

router.get("/sender-history/:mobile", getSenderHistory);
router.get("/receiver-history/:mobile", getReceiverHistory);

router.post("/", createWalkInBooking);

export default router;
