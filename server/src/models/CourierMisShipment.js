
import mongoose from "mongoose";

const courierMisShipmentSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CourierMisBatch",
      required: true,
    },

    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditBooking",
      default: null,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditClient",
      default: null,
    },

    courierCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    awbNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    bookingDate: Date,

    originPincode: String,
    destinationPincode: String,
    destinationCity: String,
    destinationState: String,

    shipmentType: String,

    actualWeightGrams: Number,
    volumetricWeightGrams: Number,
    chargeableWeightGrams: Number,

    quantity: Number,
    shipmentStatus: String,
    deliveryDate: Date,

    courierFreight: Number,
    courierFuel: Number,
    courierGST: Number,
    courierNetAmount: Number,

    sellingFreight: Number,
    sellingFuel: Number,
    sellingGST: Number,
    sellingTotal: Number,

    tariffSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CreditInvoice",
      default: null,
    },

    billingStatus: {
      type: String,
      enum: [
        "PENDING",
        "READY",
        "CLAIMED",
        "INVOICED",
        "NEEDS_REVIEW",
      ],
      default: "PENDING",
    },
    matchStatus: {
  type: String,
  enum: [
    "PENDING",
    "MATCHED",
    "UNMATCHED",
    "COURIER_MISMATCH",
    "CANCELLED",
    "ALREADY_INVOICED",
    "AMBIGUOUS",
  ],
  default: "PENDING",
},

matchedAt: {
  type: Date,
  default: null,
},

    validationErrors: {
      type: [String],
      default: [],
    },

    remarks: String,
  },
  { timestamps: true }
);

// A courier/AWB combination can have only one
// billing shipment record.
courierMisShipmentSchema.index(
  { courierCode: 1, awbNumber: 1 },
  { unique: true }
);

courierMisShipmentSchema.index({
  client: 1,
  billingStatus: 1,
});

export default mongoose.models.CourierMisShipment ||
  mongoose.model(
    "CourierMisShipment",
    courierMisShipmentSchema
  );
