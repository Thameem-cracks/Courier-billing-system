
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getCreditClientLedger } from "../controllers/creditLedgerController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCreditClientLedger);

export default router;
