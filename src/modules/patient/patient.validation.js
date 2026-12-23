
import { body, param, query } from "express-validator";

const validGenders = ["Male", "Female", "Other"];

const validRelationships = [
  "Mother",
  "Father",
  "Son",
  "Daughter",
  "Spouse",
  "Sibling",
  "Guardian",
  "Relative",
  "Other",
];


const validateContacts = (contacts) => {
  if (!Array.isArray(contacts)) {
    throw new Error("Contacts must be an array");
  }

  const primaryCount = contacts.filter(
    (contact) => contact.isPrimary === true
  ).length;

  if (primaryCount > 1) {
    throw new Error("Only one primary contact is allowed");
  }

  for (const contact of contacts) {
    if (
      contact.relatedPatientId !== undefined &&
      contact.relatedPatientId !== null &&
      contact.relatedPatientId !== "" &&
      (typeof contact.relatedPatientId !== "string" ||
        !contact.relatedPatientId.trim())
    ) {
      throw new Error("Invalid related patient ID");
    }

    if (
      contact.relationshipToPatient &&
      !validRelationships.includes(contact.relationshipToPatient)
    ) {
      throw new Error("Invalid relationship type");
    }

    if (
      contact.canReceiveReminders === true &&
      contact.consentForReminders !== true
    ) {
      throw new Error(
        "Consent is required before enabling reminders"
      );
    }

    if (
      !contact.contactName?.trim() &&
      !contact.relatedPatientId
    ) {
      throw new Error(
        "Contact name or related patient is required"
      );
    }
  }

  return true;
};

const validateDiagnosis = (diagnosis) => {
  if (!Array.isArray(diagnosis)) {
    throw new Error("Diagnosis must be an array of strings");
  }

  for (const item of diagnosis) {
    if (typeof item !== "string") {
      throw new Error("Each diagnosis must be a string");
    }

    if (!item.trim()) {
      throw new Error("Diagnosis values cannot be empty");
    }

    if (item.trim().length > 100) {
      throw new Error("Each diagnosis cannot exceed 100 characters");
    }
  }

  return true;
};

// PATIENT ID (opaque publicId; Mongo _id also accepted for backward compat)
const patientIdValidation = [
  param("id")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Invalid patient ID"),
];

const createPatientValidation = [
  body("fullName")
    .trim()
    .notEmpty()
    .withMessage("Patient name is required")
    .isLength({ max: 100 })
    .withMessage("Patient name cannot exceed 100 characters"),

  body("dateOfBirth")
    .optional({ nullable: true, checkFalsy: true })
    .isISO8601()
    .withMessage("Enter a valid date of birth")
    .custom((value) => {
      if (new Date(value) > new Date()) {
        throw new Error("Date of birth cannot be in the future");
      }
      return true;
    }),

  body("age")
    .optional({ nullable: true })
    .isInt({ min: 0, max: 150 })
    .withMessage("Age must be between 0 and 150"),

  body("gender")
    .isIn(validGenders)
    .withMessage("Invalid gender"),

  body("phoneNumber")
    .optional({ nullable: true, checkFalsy: true })
    .isString()
    .withMessage("Phone number must be a string")
    .trim(),

  body("address")
    .optional()
    .isString()
    .withMessage("Address must be a string")
    .isLength({ max: 500 })
    .withMessage("Address cannot exceed 500 characters"),

  body("diagnosis")
    .optional()
    .custom(validateDiagnosis),

  body("contacts")
    .optional()
    .custom(validateContacts),
];

const updatePatientValidation = [
  ...patientIdValidation,

  body("fullName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Patient name cannot be empty")
    .isLength({ max: 100 }),

  body("dateOfBirth")
    .optional({ nullable: true, checkFalsy: true })
    .isISO8601()
    .withMessage("Enter a valid date of birth")
    .custom((value) => {
      if (new Date(value) > new Date()) {
        throw new Error("Date of birth cannot be in the future");
      }
      return true;
    }),

  body("age")
    .optional({ nullable: true })
    .isInt({ min: 0, max: 150 })
    .withMessage("Age must be between 0 and 150"),

  body("gender")
    .optional()
    .isIn(validGenders)
    .withMessage("Invalid gender"),

  body("phoneNumber")
    .optional({ nullable: true, checkFalsy: true })
    .isString()
    .withMessage("Phone number must be a string")
    .trim(),

  body("address")
    .optional()
    .isString()
    .isLength({ max: 500 }),

  body("diagnosis")
    .optional()
    .custom(validateDiagnosis),

  body("contacts")
    .optional()
    .custom(validateContacts),
];

const getPatientByIdValidation = patientIdValidation;

const getAllPatientsValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer"),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100"),

  query("gender")
    .optional()
    .isIn(validGenders)
    .withMessage("Invalid gender filter"),

query("isActive")
  .optional()
  .isBoolean()
  .withMessage("isActive must be true or false"),

  query("search")
    .optional()
    .isString()
    .trim(),
];

const updatePatientStatusValidation = [
  ...patientIdValidation,

  body("isActive")
    .exists()
    .withMessage("isActive is required")
    .isBoolean()
    .withMessage("isActive must be a boolean"),

  body().custom((value) => {
    const allowedFields = ["isActive"];

    const unknownFields = Object.keys(value || {}).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
      throw new Error(
        `Unknown field(s): ${unknownFields.join(", ")}`
      );
    }

    return true;
  }),
];

const deletePatientValidation = patientIdValidation;

export {
  createPatientValidation,
  updatePatientValidation,
  getPatientByIdValidation,
  getAllPatientsValidation,
  updatePatientStatusValidation,
  deletePatientValidation,
};
