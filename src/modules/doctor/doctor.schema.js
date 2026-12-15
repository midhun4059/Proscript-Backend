
import mongoose from "mongoose";
import crypto from "node:crypto";

const doctorSchema = new mongoose.Schema(
  {
    // Opaque public identifier used in URLs/API routes (do not expose Mongo _id).
    publicId: {
      type: String,
      default: () => `doc_${crypto.randomUUID()}`,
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

doctorSchema.index({ specialization: 1 });
doctorSchema.index({ isActive: 1 });

const Doctor = mongoose.model("Doctor", doctorSchema);

export { Doctor };
