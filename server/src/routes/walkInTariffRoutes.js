import express from "express";

import {
  createWalkInTariff,
  getWalkInTariffs,
  getWalkInTariffById,
  updateWalkInTariff,
  updateWalkInTariffStatus,
} from "../controllers/walkInTariffController.js";

import {
  protect,
  authorize,
} from "../middleware/authMiddleware.js";

const router =
  express.Router();

// =====================================================
// AUTHENTICATION
// =====================================================

router.use(protect);

// =====================================================
// AUTHORIZATION
// =====================================================

router.use(
  authorize(
    "SUPER_ADMIN",
    "ADMIN",
    "MANAGER"
  )
);

// =====================================================
// CREATE
// =====================================================

router.post(
  "/",
  createWalkInTariff
);

// =====================================================
// GET ALL
// =====================================================

router.get(
  "/",
  getWalkInTariffs
);

// =====================================================
// STATUS
// =====================================================

router.patch(
  "/:id/status",
  updateWalkInTariffStatus
);

// =====================================================
// GET ONE
// =====================================================

router.get(
  "/:id",
  getWalkInTariffById
);

// =====================================================
// UPDATE
// =====================================================

router.put(
  "/:id",
  updateWalkInTariff
);

export default router;