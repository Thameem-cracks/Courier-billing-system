import jwt from "jsonwebtoken";
import User from "../models/User.js";

// =====================================================
// PROTECT ROUTE
// =====================================================

export const protect = async (
  req,
  res,
  next
) => {
  try {
    let token;

    const authorization =
      req.headers.authorization;

    if (
      authorization &&
      authorization.startsWith("Bearer ")
    ) {
      token = authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication required. Please login.",
      });
    }

    // -----------------------------
    // Verify Token
    // -----------------------------

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // -----------------------------
    // Find User
    // -----------------------------

    const user = await User.findById(
      decoded.userId
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message:
          "User belonging to this token no longer exists.",
      });
    }

    // -----------------------------
    // Approval Check
    // -----------------------------

    if (
      user.approvalStatus !== "APPROVED"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Your account is not approved.",
      });
    }

    // -----------------------------
    // Active Check
    // -----------------------------

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message:
          "Your account is inactive.",
      });
    }

    // Attach logged-in user
    req.user = user;

    next();
  } catch (error) {
    console.error(
      "Authentication Error:",
      error.message
    );

    if (
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message:
          "Your session has expired. Please login again.",
      });
    }

    return res.status(401).json({
      success: false,
      message:
        "Invalid authentication token.",
    });
  }
};

// =====================================================
// ROLE AUTHORIZATION
// =====================================================

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (
      !req.user ||
      !roles.includes(req.user.role)
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You do not have permission to perform this action.",
      });
    }

    next();
  };
};