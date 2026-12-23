import { body, param, query } from "express-validator";

const validAppointmentTypes = [
  "New Appointment",
  "Follow-Up",
];

const validAppointmentStatuses = [
  "Scheduled",
  "Arrived",
  "In Consultation",
  "Completed",
  "Cancelled",
  "No Show",
  "Rescheduled",
];

// APPOINTMENT ID (opaque publicId; Mongo _id also accepted for backward compat)
const appointmentIdValidation = [
  param("id")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Invalid appointment ID"),
];

const createAppointmentValidation = [
  body("patientId")
    .isMongoId()
    .withMessage("Valid patient ID is required"),

  body("doctorId")
    .isMongoId()
    .withMessage("Valid doctor ID is required"),

  body("appointmentDate")
    .isISO8601({ strict: true })
    .withMessage("Valid appointment date is required"),

  body("appointmentTime")
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage("Appointment time must be in HH:mm format"),

  body("appointmentType")
    .optional()
    .isIn(validAppointmentTypes)
    .withMessage("Invalid appointment type"),

  body("disease")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 250 })
    .withMessage("Disease cannot exceed 250 characters"),

  body("severityRating")
    .optional({ nullable: true })
    .isInt({ min: 1, max: 10 })
    .withMessage("Severity rating must be between 1 and 10")
    .toInt(),
];

const updateAppointmentValidation = [
  ...appointmentIdValidation,

  body("patientId")
    .optional()
    .isMongoId()
    .withMessage("Invalid patient ID"),

  body("doctorId")
    .optional()
    .isMongoId()
    .withMessage("Invalid doctor ID"),

  body("appointmentDate")
    .optional()
    .isISO8601({ strict: true })
    .withMessage("Enter a valid appointment date"),

  body("appointmentTime")
    .optional()
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage("Appointment time must be in HH:mm format"),

  body("appointmentType")
    .optional()
    .isIn(validAppointmentTypes)
    .withMessage("Invalid appointment type"),

  body("disease")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 250 })
    .withMessage("Disease cannot exceed 250 characters"),

  body("severityRating")
    .optional({ nullable: true })
    .isInt({ min: 1, max: 10 })
    .withMessage("Severity rating must be between 1 and 10")
    .toInt(),

  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) {
      throw new Error("Please provide at least one field to update");
    }

    if (
      (value.appointmentDate !== undefined &&
        value.appointmentTime === undefined) ||
      (value.appointmentDate === undefined &&
        value.appointmentTime !== undefined)
    ) {
      throw new Error(
        "Appointment date and time must be provided together"
      );
    }

    return true;
  }),
];

const updateAppointmentStatusValidation = [
  ...appointmentIdValidation,

  body("appointmentStatus")
    .exists()
    .withMessage("Appointment status is required")
    .bail()
    .isIn(validAppointmentStatuses)
    .withMessage("Invalid appointment status"),
];

const getAllAppointmentsValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  query("doctorId")
    .optional()
    .isMongoId()
    .withMessage("Invalid doctor ID"),

  query("patientId")
    .optional()
    .isMongoId()
    .withMessage("Invalid patient ID"),

  query("appointmentStatus")
    .optional()
    .isIn(validAppointmentStatuses)
    .withMessage("Invalid appointment status"),

  query("appointmentType")
    .optional()
    .isIn(validAppointmentTypes)
    .withMessage("Invalid appointment type"),

  query("severity")
    .optional()
    .isIn(["mild", "moderate", "severe"])
    .withMessage("Invalid severity filter"),

  query("appointmentDate")
    .optional()
    .isISO8601({ strict: true })
    .withMessage("Enter a valid appointment date"),

  query("search")
    .optional()
    .isString()
    .trim(),
];

const deleteAppointmentValidation = appointmentIdValidation;

export {
  appointmentIdValidation,
  createAppointmentValidation,
  updateAppointmentValidation,
  updateAppointmentStatusValidation,
  getAllAppointmentsValidation,
  deleteAppointmentValidation,
};
