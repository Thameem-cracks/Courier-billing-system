
import express from "express";

import {
  getAWBStockSummary,
  getAvailableAWBs,
} from "../controllers/awbStockController.js";

const router = express.Router();

// Courier-wise AWB stock summary
router.get("/summary", getAWBStockSummary);

// Available AWB numbers
router.get("/available", getAvailableAWBs);

export default router;
