
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  createCreditPayment,
  getCreditPayments,
  getCreditOutstandings,
  getCreditPaymentById,
} from "../controllers/creditPaymentController.js";

const router = express.Router();

router.use(protect);

router.get("/outstandings", getCreditOutstandings);
router.get("/", getCreditPayments);
router.get("/:id", getCreditPaymentById);
router.post("/", createCreditPayment);

export default router;
