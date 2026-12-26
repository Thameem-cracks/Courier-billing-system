
import mongoose from "mongoose";
import { notificationSchema } from "../services/bookingNotifications.js";

const partySchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, default: "" },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, default: "" },
    pincode: { type: String, required: true },
  },
  { _id: false }
);

const chargesSchema = new mongoose.Schema(
  {
    baseRate: { type: Number, default: 0 },
    additionalUnits: { type: Number, default: 0 },
    additionalAmount: { type: Number, default: 0 },
    freight: { type: Number, default: 0 },
    fuelSurchargePercent: { type: Number, default: 0 },
    fuelSurcharge: { type: Number, default: 0 },
    taxableAmount: { type: Number, default: 0 },
    gstPercent: { type: Number, default: 0 },
    gstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
  },
  { _id: false }
);

const creditBookingSchema = new mongoose.Schema(
  {
    notifications: { type: [notificationSchema], select: false, default: undefined },
    importReference: { type: String, unique: true, sparse: true },
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
    },

    bookingDate: {
      type: Date,
      default: Date.now,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      required: true,
    },

    courier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Courier",
      required: true,
    },

    awbMode: {
      type: String,
      enum: ["AUTO", "MANUAL"],
      required: true,
    },

    clientAWB: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClientAWB",
      required: true,
      unique: true,
    },

    awbNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    sender: {
      type: partySchema,
      required: true,
    },

    receiver: {
      type: partySchema,
      required: true,
    },

    receiverMaster: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReceiverMaster",
      required: true,
    },

    receiverAddressId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    destination: {
      type: String,
      required: true,
      uppercase: true,
    },

    shipmentType: {
      type: String,
      required: true,
      uppercase: true,
    },

    mode: {
      type: String,
      required: true,
      uppercase: true,
    },

    weightGrams: {
      type: Number,
      required: true,
      min: 1,
    },

    pieces: {
      type: Number,
      required: true,
      min: 1,
    },

    contents: { type: String, default: "" },

    declaredValue: {
      type: Number,
      default: 0,
      min: 0,
    },

    tariff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClientTariff",
      required: true,
    },

    charges: {
      type: chargesSchema,
      required: true,
    },

    paymentMode: {
      type: String,
      enum: ["CREDIT"],
      default: "CREDIT",
      immutable: true,
    },

    bookingStatus: {
      type: String,
      enum: ["BOOKED", "CANCELLED"],
      default: "BOOKED",
    },

invoice: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "CreditInvoice",
  default: null,
},

invoiceStatus: {
  type: String,
  enum: ["NOT_INVOICED", "INVOICED"],
  default: "NOT_INVOICED",
},

    remarks: { type: String, default: "" },
  },
  { timestamps: true }
);

creditBookingSchema.index({ "notifications.status": 1, "notifications.channel": 1 }, { sparse: true });
creditBookingSchema.index({ client: 1, bookingDate: -1 });
creditBookingSchema.index({ bookingDate: -1 });
creditBookingSchema.index({ courier: 1, awbNumber: 1 });
creditBookingSchema.index({ awbNumber: 1 });

export default mongoose.models.CreditBooking ||
  mongoose.model("CreditBooking", creditBookingSchema);
