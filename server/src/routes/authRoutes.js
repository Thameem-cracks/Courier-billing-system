import express from "express";

import {
  registerUser,
  loginUser,
  getCurrentUser,
} from "../controllers/authController.js";

import {
  protect,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// ======================================
// PUBLIC ROUTES
// ======================================

router.post(
  "/register",
  registerUser
);

router.post(
  "/login",
  loginUser
);

// ======================================
// PRIVATE ROUTES
// ======================================

router.get(
  "/me",
  protect,
  getCurrentUser
);

export default router;