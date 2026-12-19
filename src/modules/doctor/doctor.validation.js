
import { body, param, query } from "express-validator";

import { WEEK_DAYS } from "./doctor.constants.js";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function validateSpecialFee(fee) {
  if (!fee || typeof fee !== "object") {
    return true;
  }

  const enabled =
    fee.isSpecialFeeEnabled === true || fee.isSpecialFeeEnabled === "true";

  if (!enabled) {
    return true;
  }

  const raw = fee.specialFee;

  if (raw === undefined || raw === null || raw === "") {
    throw new Error("Special consultation fee is required when enabled");
  }

  const parsed = Number(raw);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error("Special consultation fee must be greater than 0");
  }

  return true;
}

// Reusable weekday checks shared by create and update.
const weeklyAvailabilityValidation = [
  body("weeklyAvailability")
    .optional()
    .isArray()
    .withMessage("Weekly availability must be an array"),

  body("weeklyAvailability.*.day")
    .if(body("weeklyAvailability").exists())
    .isIn(WEEK_DAYS)
    .withMessage(`Day must be one of: ${WEEK_DAYS.join(", ")}`),

  body("weeklyAvailability.*.isAvailable")
    .optional()
    .isBoolean()
    .withMessage("isAvailable must be true or false")
    .toBoolean(),

  body("weeklyAvailability.*.startTime")
    .if(body("weeklyAvailability").exists())
    .matches(TIME_PATTERN)
    .withMessage("Start time must be in HH:mm format"),

  body("weeklyAvailability.*.endTime")
    .if(body("weeklyAvailability").exists())
    .matches(TIME_PATTERN)
    .withMessage("End time must be in HH:mm format"),

  body("weeklyAvailability")
    .if(body("weeklyAvailability").exists())
    .custom((entries) => {
      if (!Array.isArray(entries)) return true;

      const seenDays = new Set();

      for (const entry of entries) {
        if (!entry?.day) continue;

        if (seenDays.has(entry.day)) {
          throw new Error(`Duplicate weekday: ${entry.day}`);
        }

        seenDays.add(entry.day);

        if (
          entry.startTime &&
          entry.endTime &&
          entry.endTime <= entry.startTime
        ) {
          throw new Error(
            `End time must be after start time for ${entry.day}`
          );
        }
      }

      return true;
    }),
];


// CREATE DOCTOR
const createDoctorValidation = [
  body("userId")
    .isMongoId()
    .withMessage("Valid User ID is required"),

  body("registrationNumber")
    .trim()
    .notEmpty()
    .withMessage("Registration number is required")
    .isLength({ max: 50 })
    .withMessage("Registration number cannot exceed 50 characters"),

  body("qualification")
    .trim()
    .notEmpty()
    .withMessage("Qualification is required")
    .isLength({ max: 150 })
    .withMessage("Qualification cannot exceed 150 characters"),

  body("specialization")
    .trim()
    .notEmpty()
    .withMessage("Specialization is required")
    .isLength({ max: 100 })
    .withMessage("Specialization cannot exceed 100 characters"),

  body("phoneNumber")
    .optional({ nullable: true, checkFalsy: true })
    .isString()
    .withMessage("Phone number must be a string")
    .trim(),

  body("signatureUrl")
    .optional({ nullable: true, checkFalsy: true })
    .isURL({ require_protocol: true })
    .withMessage("Enter a valid signature URL"),

  body("consultationFee")
    .exists()
    .withMessage("Consultation fee configuration is required")
    .bail()
    .isObject()
    .withMessage("Consultation fee must be an object"),

  body("consultationFee.normalFee")
    .exists()
    .withMessage("Normal consultation fee is required")
    .bail()
    .isFloat({ gt: 0 })
    .withMessage("Normal consultation fee must be greater than 0")
    .toFloat(),

  body("consultationFee.isSpecialFeeEnabled")
    .optional()
    .isBoolean()
    .withMessage("isSpecialFeeEnabled must be true or false")
    .toBoolean(),

  body("consultationFee").custom(validateSpecialFee),

  ...weeklyAvailabilityValidation,
];


// DOCTOR ID (opaque publicId; Mongo _id also accepted for backward compat)
const doctorIdValidation = [
  param("id")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Invalid Doctor ID"),
];


// UPDATE DOCTOR
const updateDoctorValidation = [
  ...doctorIdValidation,

  body("registrationNumber")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Registration number cannot be empty")
    .isLength({ max: 50 }),

  body("qualification")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Qualification cannot be empty")
    .isLength({ max: 150 }),

  body("specialization")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Specialization cannot be empty")
    .isLength({ max: 100 }),

  body("phoneNumber")
    .optional({ nullable: true })
    .isString()
    .withMessage("Phone number must be a string")
    .trim(),

  body("signatureUrl")
    .optional({ nullable: true })
    .isURL({ require_protocol: true })
    .withMessage("Enter a valid signature URL"),

  body("consultationFee")
    .optional()
    .isObject()
    .withMessage("Consultation fee must be an object"),

  body("consultationFee.normalFee")
    .if(body("consultationFee").exists())
    .exists()
    .withMessage("Normal consultation fee is required")
    .bail()
    .isFloat({ gt: 0 })
    .withMessage("Normal consultation fee must be greater than 0")
    .toFloat(),

  body("consultationFee.isSpecialFeeEnabled")
    .optional()
    .isBoolean()
    .withMessage("isSpecialFeeEnabled must be true or false")
    .toBoolean(),

  body("consultationFee").custom(validateSpecialFee),

  ...weeklyAvailabilityValidation,

  body().custom((value) => {
    if (!value || Object.keys(value).length === 0) {
      throw new Error("Please provide at least one field to update");
    }

    return true;
  }),
];


// GET ALL DOCTORS
const getAllDoctorsValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  query("isActive")
    .optional()
    .isIn(["true", "false"])
    .withMessage("isActive must be true or false"),

  query("specialization")
    .optional()
    .isString()
    .trim(),

  query("search")
    .optional()
    .isString()
    .trim(),
];


// ACTIVATE / DEACTIVATE DOCTOR
const updateDoctorStatusValidation = [
  ...doctorIdValidation,

  body("isActive")
    .exists()
    .withMessage("isActive is required")
    .bail()
    .isBoolean()
    .withMessage("isActive must be true or false"),
];

export {
  createDoctorValidation,
  doctorIdValidation,
  updateDoctorValidation,
  getAllDoctorsValidation,
  updateDoctorStatusValidation,
};
