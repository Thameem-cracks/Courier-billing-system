
import mongoose from "mongoose";

const invoiceLineSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditBooking",
      required: true,
    },
    bookingDate: Date,
    awbNumber: String,
    courierName: String,
    receiverName: String,
    destination: String,
    weightGrams: Number,
    freight: Number,
    fuelSurcharge: Number,
    taxableAmount: Number,
    gstAmount: Number,
    totalAmount: Number,
  },
  { _id: false }
);

const creditInvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
    },
    invoiceDate: {
      type: Date,
      default: Date.now,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      required: true,
    },
    periodFrom: {
      type: Date,
      required: true,
    },
    periodTo: {
      type: Date,
      required: true,
    },
    clientSnapshot: {
      companyName: String,
      billingAddress: String,
      city: String,
      state: String,
      pincode: String,
      gstin: String,
    },
    lines: {
      type: [invoiceLineSchema],
      default: [],
    },
    bookingCount: {
      type: Number,
      default: 0,
    },
    subtotal: {
      type: Number,
      default: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
    },
    grandTotal: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PARTIAL", "PAID"],
      default: "UNPAID",
    },
    invoiceStatus: {
      type: String,
      enum: ["DRAFT", "FINAL", "CANCELLED"],
      default: "DRAFT",
    },
    generationStatus: {
      type: String,
      enum: ["PROCESSING", "COMPLETE", "NEEDS_REVIEW"],
      default: "PROCESSING",
    },
    remarks: {
      type: String,
      default: "",
    },

paidAmount: {
  type: Number,
  default: 0,
  min: 0,
},

outstandingAmount: {
  type: Number,
  default: 0,
  min: 0,
},

dueDate: {
  type: Date,
  default: null,
},
finalizedAt: {
  type: Date,
  default: null,
},
invoiceSource: {
  type: String,
  enum: ["MANUAL", "COURIER_MIS"],
  default: "MANUAL",
},

misBatch: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "CourierMisBatch",
  default: null,
},
  },
  { timestamps: true }
);

creditInvoiceSchema.index(
  { misBatch: 1, client: 1 },
  {
    unique: true,
    partialFilterExpression: {
      invoiceSource: "COURIER_MIS",
    },
  }
);

export default mongoose.models.CreditInvoice ||
  mongoose.model("CreditInvoice", creditInvoiceSchema);
