
import express from "express";

import {
  createCourierAWB,
  createCourierAWBRange,
  getCourierAWBs,
} from "../controllers/courierAWBController.js";

import {
  updateAWBStatus,
} from "../controllers/awbStatusController.js";

import {
  protect,
  authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// =====================================================
// COURIER AWB MANAGEMENT
// Base URL: /api/courier-awbs
// =====================================================

// All AWB APIs require authenticated,
// approved and active users.
router.use(protect);

// 1. Register Single AWB
router.post(
  "/",
  createCourierAWB
);

// 2. Register Bulk AWBs
router.post(
  "/bulk-range",
  createCourierAWBRange
);

// 3. Get Courier AWB Register
router.get(
  "/",
  getCourierAWBs
);

// 4. Update AWB Status
// Only ADMIN can cancel or mark damaged.
router.patch(
  "/:id/status",
  authorize("ADMIN"),
  updateAWBStatus
);

export default router;
