
import mongoose from "mongoose";

const clientAWBSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      required: true,
      index: true,
    },

    courier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Courier",
      required: true,
      index: true,
    },

    awbNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    status: {
      type: String,
      enum: ["AVAILABLE", "USED", "CANCELLED"],
      default: "AVAILABLE",
    },

    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    allocatedAt: {
      type: Date,
      default: Date.now,
    },

    usedAt: {
      type: Date,
      default: null,
    },

claimToken: {
  type: String,
  default: null,
},

claimedAt: {
  type: Date,
  default: null,
},

bookingId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "CreditBooking",
  default: null,
},


    remarks: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

// One AWB number can belong to only one client allocation.
clientAWBSchema.index(
  { courier: 1, awbNumber: 1 },
  { unique: true }
);

clientAWBSchema.index({
  client: 1,
  courier: 1,
  status: 1,
});

export default mongoose.model("ClientAWB", clientAWBSchema);
