
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  calculateCreditTariff,
} from "../controllers/creditTariffCalculatorController.js";

const router = express.Router();

router.use(protect);

router.post("/calculate", calculateCreditTariff);

export default router;
