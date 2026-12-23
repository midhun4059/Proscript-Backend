
import mongoose from "mongoose";
import crypto from "node:crypto";

const patientSchema = new mongoose.Schema(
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

    patientCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    // Used when exact DOB is unknown.
    age: {
      type: Number,
      min: 0,
      max: 150,
      default: null,
    },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: true,
    },

    // A patient can share a number with family members.
    phoneNumber: {
      type: String,
      trim: true,
      default: null,
    },

    address: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    diagnosis: {
      type: [String],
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

patientSchema.pre("validate", function ensurePublicId() {
  if (!this.publicId) {
    this.publicId = `pat_${crypto.randomUUID()}`;
  }
});

// Age is calculated from DOB whenever DOB is available.
patientSchema.virtual("calculatedAge").get(function () {
  if (!this.dateOfBirth) return this.age;

  const today = new Date();
  const dob = new Date(this.dateOfBirth);

  let calculatedAge = today.getFullYear() - dob.getFullYear();

  const birthdayNotReached =
    today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() &&
      today.getDate() < dob.getDate());

  if (birthdayNotReached) calculatedAge--;

  return calculatedAge;
});

// Search indexes
patientSchema.index({ fullName: 1 });
patientSchema.index({ phoneNumber: 1 });
patientSchema.index({ isActive: 1 });
patientSchema.index({ isDeleted: 1 });

// Patient contact / family relationship
const patientContactSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },

    // If the contact is also a registered patient.
    relatedPatientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      default: null,
    },

    contactName: {
      type: String,
      trim: true,
      required: true,
    },

    relationshipToPatient: {
      type: String,
      enum: [
        "Mother",
        "Father",
        "Son",
        "Daughter",
        "Spouse",
        "Sibling",
        "Guardian",
        "Relative",
        "Other",
      ],
      default: "Other",
    },

    phoneNumber: {
      type: String,
      trim: true,
      default: null,
    },

    isPrimary: {
      type: Boolean,
      default: false,
    },

    canReceiveReminders: {
      type: Boolean,
      default: false,
    },

    consentForReminders: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

patientContactSchema.index({ patientId: 1 });
patientContactSchema.index({ relatedPatientId: 1 });

const Patient = mongoose.model("Patient", patientSchema);

const PatientContact = mongoose.model(
  "PatientContact",
  patientContactSchema
);

export { Patient, PatientContact };
