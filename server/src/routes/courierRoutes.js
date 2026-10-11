import express from "express";
import multer from "multer";

import {
  createCourier,
  getCouriers,
  getCourierById,
  updateCourier,
  updateCourierStatus,
  uploadCourierLogo,
} from "../controllers/courierController.js";

import {
  protect,
  authorize,
} from "../middleware/authMiddleware.js";

import courierLogoUpload from "../middleware/courierLogoUpload.js";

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
// LOGO UPLOAD ERROR WRAPPER
// =====================================================

const handleCourierLogoUpload =
  (req, res, next) => {
    courierLogoUpload.single(
      "logo"
    )(
      req,
      res,
      (error) => {
        if (!error) {
          next();
          return;
        }

        console.error(
          "Courier Logo Multer Error:",
          error
        );

        // File too large
        if (
          error instanceof
            multer.MulterError &&
          error.code ===
            "LIMIT_FILE_SIZE"
        ) {
          return res
            .status(400)
            .json({
              success: false,
              message:
                "Courier logo must be smaller than 5 MB.",
            });
        }

        // Wrong field name
        if (
          error instanceof
            multer.MulterError &&
          error.code ===
            "LIMIT_UNEXPECTED_FILE"
        ) {
          return res
            .status(400)
            .json({
              success: false,
              message:
                "Invalid logo upload field. The file field must be named 'logo'.",
            });
        }

        // Invalid image type
        if (
          error.code ===
          "INVALID_FILE_TYPE"
        ) {
          return res
            .status(400)
            .json({
              success: false,
              message:
                error.message,
            });
        }

        return res
          .status(400)
          .json({
            success: false,

            message:
              error.message ||
              "Unable to process courier logo.",
          });
      }
    );
  };

// =====================================================
// CREATE
// =====================================================

router.post(
  "/",
  createCourier
);

// =====================================================
// GET ALL
// =====================================================

router.get(
  "/",
  getCouriers
);

// =====================================================
// LOGO
// IMPORTANT:
// Keep special routes before /:id where practical.
// =====================================================

router.patch(
  "/:id/logo",
  handleCourierLogoUpload,
  uploadCourierLogo
);

// =====================================================
// STATUS
// =====================================================

router.patch(
  "/:id/status",
  updateCourierStatus
);

// =====================================================
// GET ONE
// =====================================================

router.get(
  "/:id",
  getCourierById
);

// =====================================================
// UPDATE
// =====================================================

router.put(
  "/:id",
  updateCourier
);

export default router;