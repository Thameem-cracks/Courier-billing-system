import express from "express";

import {
  getPendingUsers,
  approveUser,
  rejectUser,
  getAllUsers,
  updateUserRole,
  updateUserStatus,
} from "../controllers/adminController.js";

import {
  protect,
  authorize,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// =====================================================
// AUTHENTICATION
// =====================================================

router.use(protect);

// Only SUPER_ADMIN and ADMIN
router.use(
  authorize(
    "SUPER_ADMIN",
    "ADMIN"
  )
);

// =====================================================
// USER APPROVAL
// =====================================================

router.get(
  "/users/pending",
  getPendingUsers
);

router.patch(
  "/users/:userId/approve",
  approveUser
);

router.patch(
  "/users/:userId/reject",
  rejectUser
);

// =====================================================
// USER MANAGEMENT
// =====================================================

router.get(
  "/users",
  getAllUsers
);

router.patch(
  "/users/:userId/role",
  updateUserRole
);

router.patch(
  "/users/:userId/status",
  updateUserStatus
);

export default router;