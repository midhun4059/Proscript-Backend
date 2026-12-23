import mongoose from "mongoose";
import crypto from "node:crypto";

const appointmentTypes = [
  "New Appointment",
  "Follow-Up",
];

const appointmentStatuses = [ 
  "Scheduled",
  "Arrived",
  "In Consultation",
  "Completed",
  "Cancelled",
  "No Show",
  "Rescheduled",
];

const slotReservingStatuses = [
  "Scheduled",
  "Arrived",
  "In Consultation",
];

const appointmentSchema = new mongoose.Schema(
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

    // Date and time combined, interpreted in IST.
    appointmentDateTime: {
      type: Date,
      required: true,
    },

    appointmentType: {
      type: String,
      enum: appointmentTypes,
      required: true,
      default: "New Appointment",
    },

    appointmentStatus: {
      type: String,
      enum: appointmentStatuses,
      default: "Scheduled",
    },

    disease: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    // Entered by the doctor during consultation.
    severityRating: {
      type: Number,
      min: 1,
      max: 10,
      default: null,
    },

    // Internal field used to protect active appointment slots.
    reservesSlot: {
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

appointmentSchema.pre("validate", function ensurePublicId() {
  if (!this.publicId) {
    this.publicId = `apt_${crypto.randomUUID()}`;
  }
});

// Appointment listing and filtering.
appointmentSchema.index({
  appointmentDateTime: 1,
});

appointmentSchema.index({
  patientId: 1,
  appointmentDateTime: -1,
});

appointmentSchema.index({
  doctorId: 1,
  appointmentDateTime: 1,
});

// Only one slot-reserving appointment per doctor at an exact date/time.
appointmentSchema.index(
  {
    doctorId: 1,
    appointmentDateTime: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      reservesSlot: true,
    },
    name: "unique_active_doctor_appointment_slot",
  }
);

const Appointment = mongoose.model(
  "Appointment",
  appointmentSchema
);

export {
  Appointment,
  appointmentTypes,
  appointmentStatuses,
  slotReservingStatuses,
};