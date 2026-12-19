
import mongoose from "mongoose";
import crypto from "node:crypto";

import { WEEK_DAYS } from "./doctor.constants.js";

const consultationFeeSchema = new mongoose.Schema(
  {
    normalFee: {
      type: Number,
      min: 0,
      default: 0,
    },

    isSpecialFeeEnabled: {
      type: Boolean,
      default: false,
    },

    specialFee: {
      type: Number,
      min: 0,
      default: null,
    },
  },
  {
    _id: false,
  }
);

const weeklyAvailabilitySchema = new mongoose.Schema(
  {
    day: {
      type: String,
      enum: WEEK_DAYS,
      required: true,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    startTime: {
      type: String,
      required: true,
      trim: true,
    },

    endTime: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const doctorSchema = new mongoose.Schema(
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

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    qualification: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    specialization: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    phoneNumber: {
      type: String,
      trim: true,
      default: null,
    },

    signatureUrl: {
      type: String,
      default: null,
      trim: true,
    },

    consultationFee: {
      type: consultationFeeSchema,
      default: () => ({}),
    },

    weeklyAvailability: {
      type: [weeklyAvailabilitySchema],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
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
    versionKey: false,
  }
);

doctorSchema.pre("validate", function ensurePublicId() {
  if (!this.publicId) {
    this.publicId = `doc_${crypto.randomUUID()}`;
  }
});

doctorSchema.index({ specialization: 1 });
doctorSchema.index({ isActive: 1 });

const Doctor = mongoose.model("Doctor", doctorSchema);

export { Doctor };
