
import { body, param, query } from "express-validator";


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
