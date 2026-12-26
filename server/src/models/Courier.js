import mongoose from "mongoose";

const courierSchema = new mongoose.Schema(
  {
    misMapping: { sheet: String, columns: { type: Map, of: String } },
    // ==========================================
    // BASIC DETAILS
    // ==========================================

    courierCode: {
      type: String,
      required: [true, "Courier code is required"],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },

    courierName: {
      type: String,
      required: [true, "Courier name is required"],
      trim: true,
      maxlength: 150,
      index: true,
    },

    shortName: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 50,
      default: "",
    },

    // ==========================================
    // LOGO
    // ==========================================

    logo: {
      url: {
        type: String,
        default: "",
      },

      publicId: {
        type: String,
        default: "",
      },
    },

    // ==========================================
    // CONTACT DETAILS
    // ==========================================

    contactPerson: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    mobile: {
      type: String,
      trim: true,
      default: "",
    },

    alternateMobile: {
      type: String,
      trim: true,
      default: "",
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },

    // ==========================================
    // ADDRESS
    // ==========================================

    addressLine1: {
      type: String,
      trim: true,
      default: "",
    },

    addressLine2: {
      type: String,
      trim: true,
      default: "",
    },

    city: {
      type: String,
      trim: true,
      default: "",
    },

    state: {
      type: String,
      trim: true,
      default: "",
    },

    pincode: {
      type: String,
      trim: true,
      default: "",
    },

    // ==========================================
    // BUSINESS / TAX DETAILS
    // ==========================================

    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    // ==========================================
    // AWB CONFIGURATION
    // ==========================================

    awbPrefix: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    awbNumberLength: {
      type: Number,
      default: 0,
      min: 0,
    },

    // ==========================================
    // TRACKING
    // ==========================================

    trackingUrl: {
      type: String,
      trim: true,
      default: "",
    },

    // ==========================================
    // STATUS
    // ==========================================

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // ==========================================
    // AUDIT
    // ==========================================

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// =====================================================
// CLEAN DATA BEFORE SAVE
// =====================================================

courierSchema.pre("save", function () {
  if (this.courierCode) {
    this.courierCode = this.courierCode
      .trim()
      .toUpperCase();
  }

  if (this.courierName) {
    this.courierName = this.courierName.trim();
  }

  if (this.shortName) {
    this.shortName = this.shortName
      .trim()
      .toUpperCase();
  }

  if (this.contactPerson) {
    this.contactPerson = this.contactPerson.trim();
  }

  if (this.mobile) {
    this.mobile = this.mobile.trim();
  }

  if (this.alternateMobile) {
    this.alternateMobile =
      this.alternateMobile.trim();
  }

  if (this.email) {
    this.email = this.email
      .trim()
      .toLowerCase();
  }

  if (this.addressLine1) {
    this.addressLine1 =
      this.addressLine1.trim();
  }

  if (this.addressLine2) {
    this.addressLine2 =
      this.addressLine2.trim();
  }

  if (this.city) {
    this.city = this.city.trim();
  }

  if (this.state) {
    this.state = this.state.trim();
  }

  if (this.pincode) {
    this.pincode = this.pincode.trim();
  }

  if (this.gstNumber) {
    this.gstNumber = this.gstNumber
      .trim()
      .toUpperCase();
  }

  if (this.panNumber) {
    this.panNumber = this.panNumber
      .trim()
      .toUpperCase();
  }

  if (this.awbPrefix) {
    this.awbPrefix = this.awbPrefix
      .trim()
      .toUpperCase();
  }

  if (this.trackingUrl) {
    this.trackingUrl =
      this.trackingUrl.trim();
  }
});

// =====================================================
// MODEL
// =====================================================

const Courier = mongoose.model(
  "Courier",
  courierSchema
);

export default Courier;