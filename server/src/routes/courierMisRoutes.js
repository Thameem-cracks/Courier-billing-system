import { getMisMapping, saveMisMapping } from "../services/misMapping.js";

import express from "express";
import multer from "multer";

import { protect, authorize } from "../middleware/authMiddleware.js";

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

router.use(protect, authorize("SUPER_ADMIN", "ADMIN", "MANAGER", "BILLING_USER"));

router.get("/mappings/:code", async (req, res) => {
  try { return res.json(await getMisMapping(req.params.code)); }
  catch (error) { return res.status(400).json({ message: error.message }); }
});
router.put("/mappings/:code", authorize("SUPER_ADMIN", "ADMIN", "MANAGER"), async (req, res) => {
  try { return res.json(await saveMisMapping(req.params.code, req.body)); }
  catch (error) { return res.status(400).json({ message: error.message }); }
});

router.get("/template", downloadCourierMisTemplate);

router.post(
  "/preview",
  upload.single("file"),
  previewCourierMis
);

async function invoke(handler, request) {
  let status = 200;
  let payload;
  await handler(request, {
    status(value) { status = value; return this; },
    json(value) { payload = value; },
  });
  return { status, payload };
}

router.post("/import", upload.single("file"), async (req, res) => {
  if (req.body?.autoBilling !== "true") return importCourierMis(req, res);
  const { status, payload } = await invoke(importCourierMis, req);
  if (status !== 201 || !payload.importedRows) return res.status(status).json(payload);
  const billingRequest = { params: { batchId: payload.batchId }, user: req.user };
  const workflow = {};
  for (const [step, handler] of [
    ["matching", matchCourierMisBatch],
    ["tariff", calculateCourierMisTariffs],
    ["invoice", generateCourierMisDrafts],
  ]) {
    if (step === "invoice" && workflow.tariff?.counts?.ready === 0) break;
    const result = await invoke(handler, billingRequest);
    workflow[step] = result.payload;
    if (result.status >= 400) {
      return res.status(201).json({ ...payload, workflow, workflowError: result.payload?.message || "Billing requires review." });
    }
  }
  return res.status(201).json({ ...payload, workflow });
});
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
