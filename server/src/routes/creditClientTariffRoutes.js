
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getCreditClientTariffs,
  createCreditClientTariff,
  updateCreditClientTariff,
  updateCreditClientTariffStatus,
} from "../controllers/creditClientTariffController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCreditClientTariffs);
router.post("/", createCreditClientTariff);
router.put("/:id", updateCreditClientTariff);
router.patch("/:id/status", updateCreditClientTariffStatus);

export default router;
