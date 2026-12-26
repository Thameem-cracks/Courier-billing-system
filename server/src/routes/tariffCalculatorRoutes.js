
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { calculateWalkInTariff } from "../controllers/tariffCalculatorController.js";

const router = express.Router();

// Calculate Walk-in Courier Tariff
router.post("/calculate", protect, calculateWalkInTariff);

export default router;
