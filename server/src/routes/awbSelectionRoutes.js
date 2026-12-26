
import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { selectWalkInAWB } from "../controllers/awbSelectionController.js";

const router = express.Router();

router.post("/select", protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BOOKING_USER"), selectWalkInAWB);

export default router;
