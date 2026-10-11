
import express from "express";

import {
  allocateWalkInAWB,
} from "../controllers/awbAllocationController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All allocation requests require login,
// approval and an active account.
router.use(protect);

// Allocate an AVAILABLE AWB to a Walk-in Booking
router.post("/walk-in", allocateWalkInAWB);

export default router;
