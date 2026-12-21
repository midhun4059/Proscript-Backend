import mongoose from "mongoose";

// Follow-up lifecycle status (not reminder delivery status).
const followUpStatuses = [
  "pending",
  "appointment_created",
  "cancelled",
  "completed",
  "expired",
];

// Reminder delivery status (managed by backend/future worker).
const reminderStatuses = [
  "pending",
  "processing",
  "sent",
  "failed",
];

const reminderChannels = ["whatsapp", "sms"];

const reminderSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: reminderStatuses,
      default: "pending",
    },

    channel: {
      type: String,
      enum: reminderChannels,
      default: "whatsapp",
    },

    sentAt: {
      type: Date,
      default: null,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },

    processingAt: {
      type: Date,
      default: null,
    },

    nextAttemptAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  {
    _id: false,
  }
);

const followUpSchema = new mongoose.Schema(
  {
    prescriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prescription",
      required: true,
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

    followUpDate: {
      type: Date,
      required: true,
    },

    followUpStatus: {
      type: String,
      enum: followUpStatuses,
      default: "pending",
    },

    reminder: {
      type: reminderSchema,
      default: () => ({}),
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

// Only one active (non-deleted) FollowUp is allowed per prescription.
// Deleted records are excluded from the unique index so a new active record
// can be created later without touching historical data.
followUpSchema.index(
  { prescriptionId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "unique_active_followup_per_prescription",
  }
);

// Upcoming reminder lookup by date and delivery status.
followUpSchema.index({
  followUpDate: 1,
  "reminder.status": 1,
  isDeleted: 1,
});

// Patient follow-up history.
followUpSchema.index({
  patientId: 1,
  followUpDate: -1,
});

// Doctor follow-up lookup/schedule.
followUpSchema.index({
  doctorId: 1,
  followUpDate: 1,
});

const FollowUp =
  mongoose.models.FollowUp ||
  mongoose.model("FollowUp", followUpSchema);

export {
  FollowUp,
  followUpStatuses,
  reminderStatuses,
  reminderChannels,
};
