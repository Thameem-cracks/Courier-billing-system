import jwt from "jsonwebtoken";
import User from "../models/User.js";

// =====================================================
// REGISTER USER
// POST /api/auth/register
// Public
// =====================================================

export const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      mobile,
      password,
      confirmPassword,
    } = req.body;

    // -----------------------------
    // Required Fields
    // -----------------------------

    if (
      !name ||
      !email ||
      !mobile ||
      !password ||
      !confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields.",
      });
    }

    // -----------------------------
    // Clean Values
    // -----------------------------

    const cleanName = name.trim();
    const cleanEmail = email
      .toLowerCase()
      .trim();

    const cleanMobile = mobile
      .replace(/\D/g, "")
      .trim();

    // -----------------------------
    // Name Validation
    // -----------------------------

    if (cleanName.length < 3) {
      return res.status(400).json({
        success: false,
        message:
          "Name must contain at least 3 characters.",
      });
    }

    // -----------------------------
    // Email Validation
    // -----------------------------

    const emailRegex =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message:
          "Please enter a valid email address.",
      });
    }

    // -----------------------------
    // Mobile Validation
    // -----------------------------

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message:
          "Please enter a valid 10-digit mobile number.",
      });
    }

    // -----------------------------
    // Password Validation
    // -----------------------------

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 8 characters.",
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message:
          "Password and Confirm Password do not match.",
      });
    }

    // -----------------------------
    // Check Existing Email
    // -----------------------------

    const existingEmail = await User.findOne({
      email: cleanEmail,
    });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        field: "email",
        message:
          "An account already exists with this email address.",
      });
    }

    // -----------------------------
    // Check Existing Mobile
    // -----------------------------

    const existingMobile = await User.findOne({
      mobile: cleanMobile,
    });

    if (existingMobile) {
      return res.status(409).json({
        success: false,
        field: "mobile",
        message:
          "An account already exists with this mobile number.",
      });
    }

    // -----------------------------
    // Create User
    // -----------------------------

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      mobile: cleanMobile,
      password,

      // User cannot select this
      role: "BOOKING_USER",

      approvalStatus: "PENDING",

      isActive: false,
    });

    // -----------------------------
    // Response
    // -----------------------------

    return res.status(201).json({
      success: true,

      message:
        "Registration successful. Your account is waiting for administrator approval.",

      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        approvalStatus:
          user.approvalStatus,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error(
      "Register User Error:",
      error
    );

    // Mongo duplicate index fallback
    if (error.code === 11000) {
      const duplicateField =
        Object.keys(error.keyPattern || {})[0];

      return res.status(409).json({
        success: false,
        field: duplicateField,
        message:
          duplicateField === "email"
            ? "An account already exists with this email address."
            : "An account already exists with this mobile number.",
      });
    }

    return res.status(500).json({
      success: false,
      message:
        "Unable to register user. Please try again.",
    });
  }
};
// =====================================================
// GENERATE JWT
// =====================================================

const generateToken = (userId) => {
  return jwt.sign(
    {
      userId,
    },
    process.env.JWT_SECRET,
    {
      expiresIn:
        process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

// =====================================================
// LOGIN USER
// POST /api/auth/login
// Public
// =====================================================

export const loginUser = async (req, res) => {
  try {
    const {
      login,
      password,
      platform = "WEB",
    } = req.body;

    // -----------------------------
    // Validation
    // -----------------------------

    if (!login || !password) {
      return res.status(400).json({
        success: false,
        message:
          "Email/mobile and password are required.",
      });
    }

    const cleanLogin = login
      .toString()
      .trim()
      .toLowerCase();

    // -----------------------------
    // Find User
    // -----------------------------

    const user = await User.findOne({
      $or: [
        { email: cleanLogin },
        { mobile: cleanLogin },
      ],
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid email/mobile or password.",
      });
    }

    // -----------------------------
    // Password Check
    // -----------------------------

    const passwordMatched =
      await user.comparePassword(password);

    if (!passwordMatched) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid email/mobile or password.",
      });
    }

    // -----------------------------
    // Approval Check
    // -----------------------------

    if (user.approvalStatus === "PENDING") {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_PENDING",
        message:
          "Your account is waiting for administrator approval.",
      });
    }

    if (user.approvalStatus === "REJECTED") {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_REJECTED",
        message:
          "Your account registration has been rejected. Please contact the administrator.",
      });
    }

    // -----------------------------
    // Active Check
    // -----------------------------

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_INACTIVE",
        message:
          "Your account is inactive. Please contact the administrator.",
      });
    }

    // -----------------------------
    // Platform
    // -----------------------------

    const allowedPlatforms = [
      "WEB",
      "MOBILE",
    ];

    const cleanPlatform =
      allowedPlatforms.includes(
        platform.toUpperCase()
      )
        ? platform.toUpperCase()
        : "UNKNOWN";

    // -----------------------------
    // Update Login Information
    // -----------------------------

    user.lastLoginAt = new Date();

    user.lastLoginPlatform =
      cleanPlatform;

    await user.save();

    // -----------------------------
    // Generate JWT
    // -----------------------------

    const token = generateToken(
      user._id.toString()
    );

    // -----------------------------
    // Response
    // -----------------------------

    return res.status(200).json({
      success: true,

      message: "Login successful.",

      token,

      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        approvalStatus:
          user.approvalStatus,
        isActive: user.isActive,
        lastLoginAt:
          user.lastLoginAt,
        lastLoginPlatform:
          user.lastLoginPlatform,
      },
    });
  } catch (error) {
    console.error(
      "Login User Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to login. Please try again.",
    });
  }
};

// =====================================================
// GET CURRENT USER
// GET /api/auth/me
// Private
// =====================================================

export const getCurrentUser = async (
  req,
  res
) => {
  try {
    return res.status(200).json({
      success: true,

      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        mobile: req.user.mobile,
        role: req.user.role,
        approvalStatus:
          req.user.approvalStatus,
        isActive:
          req.user.isActive,
        lastLoginAt:
          req.user.lastLoginAt,
        lastLoginPlatform:
          req.user.lastLoginPlatform,
        createdAt:
          req.user.createdAt,
      },
    });
  } catch (error) {
    console.error(
      "Get Current User Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to retrieve user.",
    });
  }
};