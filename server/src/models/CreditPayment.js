
import mongoose from "mongoose";

const creditPaymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
    },

    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditInvoice",
      required: true,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      required: true,
    },

    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    paymentMode: {
      type: String,
      enum: [
        "CASH",
        "UPI",
        "NEFT",
        "RTGS",
        "IMPS",
        "CHEQUE",
        "OTHER",
      ],
      required: true,
    },

    referenceNumber: {
      type: String,
      default: "",
      trim: true,
    },

    bankName: {
      type: String,
      default: "",
      trim: true,
    },

    remarks: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["RECEIVED", "REVERSED"],
      default: "RECEIVED",
    },

    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
    },
  },
  { timestamps: true }
);

creditPaymentSchema.index({
  client: 1,
  paymentDate: -1,
});

creditPaymentSchema.index({
  invoice: 1,
  paymentDate: -1,
});

export default mongoose.models.CreditPayment ||
  mongoose.model("CreditPayment", creditPaymentSchema);
