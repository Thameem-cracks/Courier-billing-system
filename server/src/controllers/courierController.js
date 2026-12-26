import sharp from "sharp";
import Courier from "../models/Courier.js";
import cloudinary from "../config/cloudinary.js";

// =====================================================
// HELPER - UPLOAD BUFFER TO CLOUDINARY
// =====================================================

const uploadBufferToCloudinary = (
  buffer
) => {
  return new Promise(
    (resolve, reject) => {
      const uploadStream =
        cloudinary.uploader.upload_stream(
          {
            folder:
              "courier-billing/courier-logos",

            resource_type:
              "image",

            transformation: [
              {
                width: 500,
                height: 500,
                crop: "limit",
                quality: "auto",
                fetch_format:
                  "auto",
              },
            ],
          },

          (
            error,
            result
          ) => {
            if (error) {
              reject(error);
              return;
            }

            resolve(result);
          }
        );

      uploadStream.end(
        buffer
      );
    }
  );
};

// =====================================================
// HELPER - DELETE CLOUDINARY IMAGE
// =====================================================

const deleteCloudinaryImage =
  async (publicId) => {
    if (!publicId) {
      return;
    }

    try {
      await cloudinary.uploader.destroy(
        publicId,
        {
          resource_type:
            "image",
        }
      );
    } catch (error) {
      console.error(
        "Cloudinary Delete Error:",
        error.message
      );
    }
  };

// =====================================================
// CREATE COURIER
// POST /api/couriers
// =====================================================

export const createCourier =
  async (req, res) => {
    try {
      const {
        courierCode,
        courierName,
        shortName,
        contactPerson,
        mobile,
        alternateMobile,
        email,
        addressLine1,
        addressLine2,
        city,
        state,
        pincode,
        gstNumber,
        panNumber,
        awbPrefix,
        awbNumberLength,
        trackingUrl,
      } = req.body;

      // ==========================================
      // REQUIRED FIELDS
      // ==========================================

      if (
        !courierCode?.trim()
      ) {
        return res
          .status(400)
          .json({
            success: false,
            field:
              "courierCode",
            message:
              "Courier code is required.",
          });
      }

      if (
        !courierName?.trim()
      ) {
        return res
          .status(400)
          .json({
            success: false,
            field:
              "courierName",
            message:
              "Courier name is required.",
          });
      }

      const normalizedCode =
        courierCode
          .trim()
          .toUpperCase();

      // ==========================================
      // DUPLICATE CHECK
      // ==========================================

      const existingCourier =
        await Courier.findOne({
          courierCode:
            normalizedCode,
        });

      if (
        existingCourier
      ) {
        return res
          .status(409)
          .json({
            success: false,
            field:
              "courierCode",
            message:
              "Courier code already exists.",
          });
      }

      // ==========================================
      // CREATE
      // ==========================================

      const courier =
        await Courier.create({
          courierCode:
            normalizedCode,

          courierName:
            courierName.trim(),

          shortName:
            shortName?.trim() ||
            "",

          contactPerson:
            contactPerson?.trim() ||
            "",

          mobile:
            mobile?.trim() ||
            "",

          alternateMobile:
            alternateMobile?.trim() ||
            "",

          email:
            email
              ?.trim()
              .toLowerCase() ||
            "",

          addressLine1:
            addressLine1?.trim() ||
            "",

          addressLine2:
            addressLine2?.trim() ||
            "",

          city:
            city?.trim() ||
            "",

          state:
            state?.trim() ||
            "",

          pincode:
            pincode?.trim() ||
            "",

          gstNumber:
            gstNumber?.trim() ||
            "",

          panNumber:
            panNumber?.trim() ||
            "",

          awbPrefix:
            awbPrefix?.trim() ||
            "",

          awbNumberLength:
            Number(
              awbNumberLength
            ) || 0,

          trackingUrl:
            trackingUrl?.trim() ||
            "",

          isActive: true,

          createdBy:
            req.user._id,
        });

      return res
        .status(201)
        .json({
          success: true,

          message:
            "Courier created successfully.",

          courier,
        });
    } catch (error) {
      console.error(
        "Create Courier Error:",
        error
      );

      if (
        error.code ===
        11000
      ) {
        return res
          .status(409)
          .json({
            success: false,
            message:
              "Courier code already exists.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,
          message:
            error.message ||
            "Unable to create courier.",
        });
    }
  };

// =====================================================
// GET ALL COURIERS
// GET /api/couriers
// =====================================================

export const getCouriers =
  async (req, res) => {
    try {
      const {
        search = "",
        status = "ALL",
      } = req.query;

      const query = {};

      // ==========================================
      // SEARCH
      // ==========================================

      if (
        search.trim()
      ) {
        const regex =
          new RegExp(
            search.trim(),
            "i"
          );

        query.$or = [
          {
            courierCode:
              regex,
          },
          {
            courierName:
              regex,
          },
          {
            shortName:
              regex,
          },
          {
            contactPerson:
              regex,
          },
          {
            mobile:
              regex,
          },
        ];
      }

      // ==========================================
      // STATUS
      // ==========================================

      if (
        status ===
        "ACTIVE"
      ) {
        query.isActive =
          true;
      }

      if (
        status ===
        "INACTIVE"
      ) {
        query.isActive =
          false;
      }

      const couriers =
        await Courier.find(
          query
        )
          .populate(
            "createdBy",
            "name email"
          )
          .populate(
            "updatedBy",
            "name email"
          )
          .sort({
            courierName: 1,
          });

      return res
        .status(200)
        .json({
          success: true,
          count:
            couriers.length,
          couriers,
        });
    } catch (error) {
      console.error(
        "Get Couriers Error:",
        error
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Unable to retrieve couriers.",
        });
    }
  };

// =====================================================
// GET SINGLE COURIER
// GET /api/couriers/:id
// =====================================================

export const getCourierById =
  async (req, res) => {
    try {
      const courier =
        await Courier.findById(
          req.params.id
        )
          .populate(
            "createdBy",
            "name email"
          )
          .populate(
            "updatedBy",
            "name email"
          );

      if (!courier) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Courier not found.",
          });
      }

      return res
        .status(200)
        .json({
          success: true,
          courier,
        });
    } catch (error) {
      console.error(
        "Get Courier Error:",
        error
      );

      if (
        error.name ===
        "CastError"
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Invalid courier ID.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Unable to retrieve courier.",
        });
    }
  };

// =====================================================
// UPDATE COURIER
// PUT /api/couriers/:id
// =====================================================

export const updateCourier =
  async (req, res) => {
    try {
      const courier =
        await Courier.findById(
          req.params.id
        );

      if (!courier) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Courier not found.",
          });
      }

      const {
        courierCode,
        courierName,
        shortName,
        contactPerson,
        mobile,
        alternateMobile,
        email,
        addressLine1,
        addressLine2,
        city,
        state,
        pincode,
        gstNumber,
        panNumber,
        awbPrefix,
        awbNumberLength,
        trackingUrl,
      } = req.body;

      // ==========================================
      // COURIER CODE
      // ==========================================

      if (
        courierCode !==
        undefined
      ) {
        if (
          !courierCode.trim()
        ) {
          return res
            .status(400)
            .json({
              success: false,
              field:
                "courierCode",
              message:
                "Courier code is required.",
            });
        }

        const normalizedCode =
          courierCode
            .trim()
            .toUpperCase();

        const duplicate =
          await Courier.findOne(
            {
              courierCode:
                normalizedCode,

              _id: {
                $ne:
                  courier._id,
              },
            }
          );

        if (duplicate) {
          return res
            .status(409)
            .json({
              success: false,
              field:
                "courierCode",
              message:
                "Courier code already exists.",
            });
        }

        courier.courierCode =
          normalizedCode;
      }

      // ==========================================
      // COURIER NAME
      // ==========================================

      if (
        courierName !==
        undefined
      ) {
        if (
          !courierName.trim()
        ) {
          return res
            .status(400)
            .json({
              success: false,
              field:
                "courierName",
              message:
                "Courier name is required.",
            });
        }

        courier.courierName =
          courierName.trim();
      }

      // ==========================================
      // OPTIONAL FIELDS
      // ==========================================

      if (
        shortName !==
        undefined
      ) {
        courier.shortName =
          shortName.trim();
      }

      if (
        contactPerson !==
        undefined
      ) {
        courier.contactPerson =
          contactPerson.trim();
      }

      if (
        mobile !== undefined
      ) {
        courier.mobile =
          mobile.trim();
      }

      if (
        alternateMobile !==
        undefined
      ) {
        courier.alternateMobile =
          alternateMobile.trim();
      }

      if (
        email !== undefined
      ) {
        courier.email =
          email
            .trim()
            .toLowerCase();
      }

      if (
        addressLine1 !==
        undefined
      ) {
        courier.addressLine1 =
          addressLine1.trim();
      }

      if (
        addressLine2 !==
        undefined
      ) {
        courier.addressLine2 =
          addressLine2.trim();
      }

      if (
        city !== undefined
      ) {
        courier.city =
          city.trim();
      }

      if (
        state !== undefined
      ) {
        courier.state =
          state.trim();
      }

      if (
        pincode !== undefined
      ) {
        courier.pincode =
          pincode.trim();
      }

      if (
        gstNumber !==
        undefined
      ) {
        courier.gstNumber =
          gstNumber
            .trim()
            .toUpperCase();
      }

      if (
        panNumber !==
        undefined
      ) {
        courier.panNumber =
          panNumber
            .trim()
            .toUpperCase();
      }

      if (
        awbPrefix !==
        undefined
      ) {
        courier.awbPrefix =
          awbPrefix
            .trim()
            .toUpperCase();
      }

      if (
        awbNumberLength !==
        undefined
      ) {
        courier.awbNumberLength =
          Number(
            awbNumberLength
          ) || 0;
      }

      if (
        trackingUrl !==
        undefined
      ) {
        courier.trackingUrl =
          trackingUrl.trim();
      }

      courier.updatedBy =
        req.user._id;

      await courier.save();

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Courier updated successfully.",

          courier,
        });
    } catch (error) {
      console.error(
        "Update Courier Error:",
        error
      );

      if (
        error.name ===
        "CastError"
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Invalid courier ID.",
          });
      }

      if (
        error.code ===
        11000
      ) {
        return res
          .status(409)
          .json({
            success: false,
            message:
              "Courier code already exists.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            error.message ||
            "Unable to update courier.",
        });
    }
  };

// =====================================================
// ACTIVATE / DEACTIVATE
// PATCH /api/couriers/:id/status
// =====================================================

export const updateCourierStatus =
  async (req, res) => {
    try {
      const {
        isActive,
      } = req.body;

      if (
        typeof isActive !==
        "boolean"
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "isActive must be true or false.",
          });
      }

      const courier =
        await Courier.findById(
          req.params.id
        );

      if (!courier) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Courier not found.",
          });
      }

      courier.isActive =
        isActive;

      courier.updatedBy =
        req.user._id;

      await courier.save();

      return res
        .status(200)
        .json({
          success: true,

          message:
            isActive
              ? `${courier.courierName} activated successfully.`
              : `${courier.courierName} deactivated successfully.`,

          courier: {
            id:
              courier._id,

            courierCode:
              courier.courierCode,

            courierName:
              courier.courierName,

            isActive:
              courier.isActive,
          },
        });
    } catch (error) {
      console.error(
        "Courier Status Error:",
        error
      );

      if (
        error.name ===
        "CastError"
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Invalid courier ID.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Unable to update courier status.",
        });
    }
  };

// =====================================================
// UPLOAD / REPLACE COURIER LOGO
// PATCH /api/couriers/:id/logo
// =====================================================

export const uploadCourierLogo =
  async (req, res) => {
    let newPublicId = null;

    try {
      // ==========================================
      // CHECK FILE
      // ==========================================

      if (!req.file) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Please select a courier logo.",
          });
      }

      // ==========================================
      // CHECK COURIER
      // ==========================================

      const courier =
        await Courier.findById(
          req.params.id
        );

      if (!courier) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Courier not found.",
          });
      }

      // ==========================================
      // VERIFY CLOUDINARY CONFIG
      // ==========================================

      if (process.env.LOCAL_LOGO_STORAGE === "true" && process.env.NODE_ENV !== "production") {
        let image;
        try {
          image = await sharp(req.file.buffer, { limitInputPixels: 16_000_000 })
            .rotate().resize(320, 320, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82 }).toBuffer();
        } catch {
          return res.status(400).json({ success: false, message: "Choose a readable logo image." });
        }
        courier.logo = { url: "data:image/webp;base64," + image.toString("base64"), publicId: "" };
        courier.updatedBy = req.user._id;
        await courier.save();
        return res.json({ success: true, message: "Courier logo updated successfully.", logo: courier.logo, courier });
      }

      const cloudinaryConfig =
        cloudinary.config();

      if (
        !cloudinaryConfig.cloud_name ||
        !cloudinaryConfig.api_key ||
        !cloudinaryConfig.api_secret
      ) {
        console.error(
          "Cloudinary configuration is incomplete."
        );

        return res
          .status(500)
          .json({
            success: false,
            message:
              "Cloudinary configuration is incomplete. Check server environment variables.",
          });
      }

      // ==========================================
      // UPLOAD NEW IMAGE
      // ==========================================

      console.log(
        `Uploading logo for courier: ${courier.courierName}`
      );

      const uploadResult =
        await uploadBufferToCloudinary(
          req.file.buffer
        );

      newPublicId =
        uploadResult.public_id;

      if (
        !uploadResult.secure_url ||
        !uploadResult.public_id
      ) {
        throw new Error(
          "Cloudinary did not return the uploaded image information."
        );
      }

      // ==========================================
      // REMEMBER OLD LOGO
      // ==========================================

      const oldPublicId =
        courier.logo
          ?.publicId ||
        "";

      // ==========================================
      // UPDATE DATABASE
      // ==========================================

      courier.logo = {
        url:
          uploadResult.secure_url,

        publicId:
          uploadResult.public_id,
      };

      courier.updatedBy =
        req.user._id;

      await courier.save();

      // New image is now safely saved in DB.
      // Don't remove it during catch cleanup.
      newPublicId = null;

      // ==========================================
      // DELETE OLD LOGO
      // ==========================================

      if (
        oldPublicId &&
        oldPublicId !==
          uploadResult.public_id
      ) {
        await deleteCloudinaryImage(
          oldPublicId
        );
      }

      console.log(
        `✅ Logo updated: ${courier.courierName}`
      );

      return res
        .status(200)
        .json({
          success: true,

          message:
            "Courier logo updated successfully.",

          logo:
            courier.logo,

          courier: {
            _id:
              courier._id,

            courierCode:
              courier.courierCode,

            courierName:
              courier.courierName,

            logo:
              courier.logo,
          },
        });
    } catch (error) {
      console.error(
        "Upload Courier Logo Error:"
      );

      console.error(
        error
      );

      // If Cloudinary upload succeeded but
      // MongoDB update failed, remove new image.
      if (newPublicId) {
        await deleteCloudinaryImage(
          newPublicId
        );
      }

      if (
        error.name ===
        "CastError"
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Invalid courier ID.",
          });
      }

      return res
        .status(500)
        .json({
          success: false,

          message:
            error.message ||
            "Unable to upload courier logo.",
        });
    }
  };