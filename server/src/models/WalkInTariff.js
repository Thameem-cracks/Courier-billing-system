import mongoose from "mongoose";

const walkInTariffSchema = new mongoose.Schema(
  {
    courier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Courier",
      required: true,
      index: true,
    },

    tariffName: {
      type: String,
      required: true,
      trim: true,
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
      enum: ["DOCUMENT", "NON_DOCUMENT", "PARCEL"],
    },

    mode: {
      type: String,
      required: true,
      enum: ["AIR", "SURFACE"],
    },

    startingWeight: {
      type: Number,
      required: true,
      min: 1,
    },

    endingWeight: {
      type: Number,
      required: true,
      min: 1,
    },

    baseRate: {
      type: Number,
      required: true,
      min: 0,
    },

    minimumCharge: {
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

    effectiveFrom: {
      type: Date,
      required: true,
    },

    effectiveTo: {
      type: Date,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    remarks: {
      type: String,
      trim: true,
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
  { timestamps: true }
);

walkInTariffSchema.pre("validate", function () {
  if (
    this.startingWeight != null &&
    this.endingWeight != null &&
    this.startingWeight > this.endingWeight
  ) {
    this.invalidate(
      "endingWeight",
      "Ending weight must be greater than or equal to starting weight."
    );
  }

  for (const field of ["startingWeight", "endingWeight"]) {
    if (
      this[field] != null &&
      (!Number.isSafeInteger(this[field]) || this[field] < 1)
    ) {
      this.invalidate(
        field,
        `${field} must be a positive whole number of grams.`
      );
    }
  }

  if (
    this.effectiveTo &&
    this.effectiveFrom &&
    this.effectiveTo < this.effectiveFrom
  ) {
    this.invalidate(
      "effectiveTo",
      "Effective To cannot precede Effective From."
    );
  }
});

walkInTariffSchema.index({
  courier: 1,
  destination: 1,
  shipmentType: 1,
  mode: 1,
  isActive: 1,
  startingWeight: 1,
  endingWeight: 1,
});

export default mongoose.model(
  "WalkInTariff",
  walkInTariffSchema
);