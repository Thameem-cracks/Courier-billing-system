
import express from "express";
import multer from "multer";

import { protect } from "../middleware/authMiddleware.js";

import {
  downloadCourierMisTemplate,
} from "../controllers/courierMisTemplateController.js";

import {
  previewCourierMis,
  importCourierMis,
} from "../controllers/courierMisController.js";
import {
  matchCourierMisBatch,
  getCourierMisMatchingSummary,
} from "../controllers/courierMisMatchingController.js";
import {
  calculateCourierMisTariffs,
  getCourierMisTariffSummary,
} from "../controllers/courierMisTariffController.js";

import {
  generateCourierMisDrafts,
  getCourierMisInvoices,
} from "../controllers/courierMisInvoiceController.js";


const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    if (!/\.(xlsx|xls|csv)$/i.test(file.originalname)) {
      return callback(
        new Error("Only Excel and CSV files are allowed.")
      );
    }

    callback(null, true);
  },
});

router.use(protect);

router.get("/template", downloadCourierMisTemplate);

router.post(
  "/preview",
  upload.single("file"),
  previewCourierMis
);

router.post(
  "/import",
  upload.single("file"),
  importCourierMis
);
router.post(
  "/:batchId/match-awbs",
  matchCourierMisBatch
);

router.get(
  "/:batchId/matching-summary",
  getCourierMisMatchingSummary
);
router.post(
  "/:batchId/calculate-tariffs",
  calculateCourierMisTariffs
);

router.get(
  "/:batchId/tariff-summary",
  getCourierMisTariffSummary
);

router.post(
  "/:batchId/generate-drafts",
  generateCourierMisDrafts
);

router.get(
  "/:batchId/invoices",
  getCourierMisInvoices
);
export default router;
