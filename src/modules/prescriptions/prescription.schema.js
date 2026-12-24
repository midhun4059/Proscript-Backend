import mongoose from "mongoose";
import crypto from "node:crypto";

const prescriptionStatuses = ["draft", "finalized"];

// Each embedded medication/supplement item keeps its own subdocument _id.
const prescriptionMedicationSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medicine",
    required: true,
  },

  dose: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },

  frequency: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },

  durationDays: {
    type: Number,
    required: true,
    min: 1,
    max: 3650,
  },

  remarks: {
    type: String,
    trim: true,
    maxlength: 500,
    default: "",
  },
});

const prescriptionSupplementSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Medicine",
    required: true,
  },

  dose: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },

  frequency: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },

  durationDays: {
    type: Number,
    required: true,
    min: 1,
    max: 3650,
  },

  remarks: {
    type: String,
    trim: true,
    maxlength: 500,
    default: "",
  },
});

// Snapshot of stock quantities deducted for this prescription. Used to adjust
// stock when a finalized prescription is edited, downgraded or deleted.
const prescriptionStockDeductionSchema = new mongoose.Schema(
  {
    stockItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StockItem",
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    _id: false,
  }
);

const prescriptionSchema = new mongoose.Schema(
  {
    // Opaque public identifier used in URLs/API routes (do not expose Mongo _id).
    // Generated in the pre-validate hook so Mongoose does not mint a throwaway
    // default value when hydrating legacy documents that lack a publicId.
    publicId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
      trim: true,
    },

    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },

    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
    },

    symptoms: {
      type: [String],
      default: [],
    },

    notes: {
      type: [String],
      default: [],
    },

    diagnosis: {
      type: [String],
      default: [],
    },

    investigations: {
      type: [String],
      default: [],
    },

    radiology: {
      type: [String],
      default: [],
    },

    consultations: {
      type: [String],
      default: [],
    },

    generalAdvice: {
      type: [String],
      default: [],
    },

    medications: {
      type: [prescriptionMedicationSchema],
      default: [],
    },

    supplements: {
      type: [prescriptionSupplementSchema],
      default: [],
    },

    stockDeductions: {
      type: [prescriptionStockDeductionSchema],
      default: [],
    },

    prescriptionStatus: {
      type: String,
      enum: prescriptionStatuses,
      default: "draft",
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

    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

prescriptionSchema.pre("validate", function ensurePublicId() {
  if (!this.publicId) {
    this.publicId = `prs_${crypto.randomUUID()}`;
  }
});

// Prescription listing/filtering indexes.
prescriptionSchema.index({ patientId: 1, isDeleted: 1, createdAt: -1 });
prescriptionSchema.index({ doctorId: 1, isDeleted: 1, createdAt: -1 });
prescriptionSchema.index({ appointmentId: 1, isDeleted: 1 });
prescriptionSchema.index({
  prescriptionStatus: 1,
  isDeleted: 1,
  createdAt: -1,
});
prescriptionSchema.index({ isDeleted: 1, createdAt: -1 });

const Prescription =
  mongoose.models.Prescription ||
  mongoose.model("Prescription", prescriptionSchema);

export {
  Prescription,
  prescriptionStatuses,
  prescriptionMedicationSchema,
  prescriptionSupplementSchema,
  prescriptionStockDeductionSchema,
};
