
import mongoose from "mongoose";

const courierMisBatchSchema = new mongoose.Schema(
  {
    billingMonth: String,
    fileName: {
      type: String,
      required: true,
    },

    fileHash: {
      type: String,
      required: true,
      unique: true,
    },

    status: {
      type: String,
      enum: [
        "VALIDATING",
        "READY",
        "PROCESSING",
        "COMPLETE",
        "PARTIAL",
        "FAILED",
        "NEEDS_REVIEW",
      ],
      default: "VALIDATING",
    },

    totalRows: {
      type: Number,
      default: 0,
    },

    validRows: {
      type: Number,
      default: 0,
    },

    duplicateRows: {
      type: Number,
      default: 0,
    },

    errorRows: {
      type: Number,
      default: 0,
    },

    invoicedRows: {
      type: Number,
      default: 0,
    },

    errors: {
      type: [
        {
          rowNumber: Number,
          awbNumber: String,
          message: String,
        },
      ],
      default: [],
    },
billingRunState: {
  type: String,
  enum: ["IDLE", "RUNNING", "DONE", "NEEDS_REVIEW"],
  default: "IDLE",
},

billingStartedAt: {
  type: Date,
  default: null,
},

billingCompletedAt: {
  type: Date,
  default: null,
},
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, suppressReservedKeysWarning: true }
);

export default mongoose.models.CourierMisBatch ||
  mongoose.model("CourierMisBatch", courierMisBatchSchema);
