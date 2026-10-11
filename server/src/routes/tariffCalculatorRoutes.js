
import express from "express";
import { calculateWalkInTariff } from "../controllers/tariffCalculatorController.js";

const router = express.Router();

// Calculate Walk-in Courier Tariff
router.post("/calculate", calculateWalkInTariff);

export default router;
