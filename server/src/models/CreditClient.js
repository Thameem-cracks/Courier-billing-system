
import mongoose from "mongoose";

const creditClientSchema = new mongoose.Schema(
  {
    clientCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    companyName: {
      type: String,
      required: true,
      trim: true,
    },

    contactPerson: {
      type: String,
      required: true,
      trim: true,
    },

    mobile: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{10}$/,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },

    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },

    pan: {
      type: String,
      uppercase: true,
      trim: true,
      default: "",
    },

    billingAddress: {
      type: String,
      required: true,
      trim: true,
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
    },

    pincode: {
      type: String,
      required: true,
      match: /^\d{6}$/,
    },

    creditLimit: {
      type: Number,
      default: 0,
      min: 0,
    },

    creditDays: {
      type: Number,
      default: 30,
      min: 0,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },

    remarks: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

creditClientSchema.index({ companyName: 1 });

export default mongoose.model(
  "CreditClient",
  creditClientSchema
);
