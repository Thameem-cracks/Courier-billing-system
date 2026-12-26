
import mongoose from "mongoose";
import { notificationSchema } from "../services/bookingNotifications.js";

const bookingSchema = new mongoose.Schema(
  {
    notifications: { type: [notificationSchema], select: false, default: undefined },
    importReference: { type: String, unique: true, sparse: true },
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    bookingType: {
      type: String,
      enum: ["WALK_IN", "CREDIT"],
      default: "WALK_IN",
      required: true,
    },

    bookingDate: {
      type: Date,
      default: Date.now,
    },

    courier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Courier",
      required: true,
    },

    awb: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CourierAWB",
      required: true,
      unique: true,
    },

    awbNumber: {
      type: String,
      required: true,
      trim: true,
    },

    // CUSTOMER / SENDER
    sender: {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      mobile: {
        type: String,
        required: true,
        trim: true,
      },
      email: {
        type: String,
        default: "",
      },
      address: {
        type: String,
        required: true,
      },
      pincode: {
        type: String,
        required: true,
      },
    },

    // RECEIVER
    receiver: {
      email: { type: String, default: "", trim: true },
      name: {
        type: String,
        required: true,
        trim: true,
      },
      mobile: {
        type: String,
        required: true,
        trim: true,
      },
      address: {
        type: String,
        required: true,
      },
      city: {
        type: String,
        required: true,
      },
      state: {
        type: String,
        default: "",
      },
      pincode: {
        type: String,
        required: true,
      },
    },

    // SHIPMENT
    shipmentType: {
      type: String,
      enum: ["DOCUMENT", "NON_DOCUMENT", "PARCEL"],
      required: true,
    },

    mode: {
      type: String,
      enum: ["AIR", "SURFACE"],
      required: true,
    },

    weightGrams: {
      type: Number,
      required: true,
      min: 1,
    },

    pieces: {
      type: Number,
      default: 1,
      min: 1,
    },

    declaredValue: {
      type: Number,
      default: 0,
      min: 0,
    },

    description: {
      type: String,
      default: "",
    },

    // TARIFF AND CHARGES
    tariff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WalkInTariff",
      default: null,
    },

    charges: {
      baseRate: {
        type: Number,
        default: 0,
      },
      fuelSurcharge: {
        type: Number,
        default: 0,
      },
      gstAmount: {
        type: Number,
        default: 0,
      },
      otherCharges: {
        type: Number,
        default: 0,
      },
      totalAmount: {
        type: Number,
        required: true,
        min: 0,
      },
    },

    // PAYMENT
    paymentMode: {
      type: String,
      enum: ["CASH", "UPI", "CARD", "CREDIT"],
      default: "CASH",
    },

    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED"],
      default: "PENDING",
    },

    gatewayLink: { id: String, url: String },
    paymentReference: {
      type: String,
      default: "",
    },

    // BOOKING STATUS
    status: {
      type: String,
      enum: [
        "BOOKED",
        "CANCELLED",
        "IN_TRANSIT",
        "DELIVERED",
        "RETURNED",
      ],
      default: "BOOKED",
    },

    remarks: {
      type: String,
      default: "",
    },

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

// Indexes for searching and reporting
bookingSchema.index({ "notifications.status": 1, "notifications.channel": 1 }, { sparse: true });
bookingSchema.index({ bookingDate: -1 });
bookingSchema.index({ courier: 1, bookingDate: -1 });
bookingSchema.index({ courier: 1, awbNumber: 1 });
bookingSchema.index({ bookingType: 1, "sender.mobile": 1, bookingDate: -1, _id: -1 });
bookingSchema.index({ "receiver.mobile": 1 });
bookingSchema.index({ status: 1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
