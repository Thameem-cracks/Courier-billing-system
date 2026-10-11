
import mongoose from "mongoose";

const courierAWBSchema = new mongoose.Schema(
  {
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
    },

    status: {
      type: String,
      enum: [
        "AVAILABLE",
        "ALLOCATED",
        "BOOKED",
        "CANCELLED",
        "DAMAGED",
      ],
      default: "AVAILABLE",
      index: true,
    },

    awbType: {
      type: String,
      enum: ["WALK_IN", "CREDIT", "BOTH"],
      default: "BOTH",
    },

    shipmentType: {
      type: String,
      enum: ["DOCUMENT", "NON_DOCUMENT", "PARCEL", "ALL"],
      default: "ALL",
    },

    receivedDate: {
      type: Date,
      default: Date.now,
    },

    batchNumber: {
      type: String,
      trim: true,
      default: "",
    },

    assignedClient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      default: null,
    },

    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null,
    },

    remarks: {
      type: String,
      trim: true,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

reservationToken: {
  type: String,
  default: null,
  index: true,
},

reservedAt: {
  type: Date,
  default: null,
},

  },
  {
    timestamps: true,
  }
);

// AWB number must be unique within each courier.
courierAWBSchema.index(
  { courier: 1, awbNumber: 1 },
  { unique: true }
);

export default mongoose.model(
  "CourierAWB",
  courierAWBSchema
);
