
import mongoose from "mongoose";

const creditClientTariffSchema = new mongoose.Schema(
  {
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

    destination: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    shipmentType: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    mode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    minWeight: {
      type: Number,
      required: true,
      min: 0,
    },

    maxWeight: {
      type: Number,
      required: true,
      min: 0,
    },

    rate: {
      type: Number,
      required: true,
      min: 0,
    },

    additionalWeight: {
      type: Number,
      default: 0,
      min: 0,
    },

    additionalRate: {
      type: Number,
      default: 0,
      min: 0,
    },

    fuelSurchargePercent: {
      type: Number,
      default: 0,
      min: 0,
    },

    gstPercent: {
      type: Number,
      default: 18,
      min: 0,
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },
  },
  { timestamps: true }
);

creditClientTariffSchema.pre("validate", function (next) {
  if (this.maxWeight < this.minWeight) {
    this.invalidate(
      "maxWeight",
      "Maximum weight must be greater than or equal to minimum weight."
    );
  }

  if (typeof next === "function") next();
});

creditClientTariffSchema.index({
  client: 1,
  courier: 1,
  destination: 1,
  shipmentType: 1,
  mode: 1,
});

export default mongoose.model(
  "CreditClientTariff",
  creditClientTariffSchema
);
