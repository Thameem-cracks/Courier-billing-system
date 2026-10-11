
import mongoose from "mongoose";

const addressSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, default: "", trim: true },
    pincode: {
      type: String,
      required: true,
      match: /^\d{6}$/,
    },
    landmark: { type: String, default: "" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const receiverSchema = new mongoose.Schema(
  {
    receiverName: {
      type: String,
      required: true,
      trim: true,
    },
    mobile: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{10}$/,
    },
    email: { type: String, default: "", lowercase: true },
    addresses: { type: [addressSchema], default: [] },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },
  { timestamps: true }
);

export default mongoose.models.ReceiverMaster ||
  mongoose.model("ReceiverMaster", receiverSchema);
