
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  previewCreditInvoice,
  generateCreditInvoice,
  getCreditInvoices,
  getCreditInvoiceById,
    finalizeCreditInvoice,
} from "../controllers/creditInvoiceController.js";

const router = express.Router();

router.use(protect);

router.post("/preview", previewCreditInvoice);
router.post("/generate", generateCreditInvoice);
router.get("/", getCreditInvoices);
router.get("/:id", getCreditInvoiceById);
router.post("/:id/finalize", finalizeCreditInvoice);

export default router;
