import { body, param, query } from "express-validator";

// Create package validation
const createPackageValidation = [
  body("packageName")
    .trim()
    .notEmpty()
    .withMessage("Package name is required.")
    .isLength({ max: 150 })
    .withMessage("Package name cannot exceed 150 characters."),

  body("medicineIds")
    .exists()
    .withMessage("Medicine IDs are required.")
    .isArray({ min: 1 })
    .withMessage("At least one medicine must be selected."),

  body("medicineIds.*")
    .isMongoId()
    .withMessage("Every medicine ID must be a valid MongoDB ID."),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string.")
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters."),
];

// Update package validation
const updatePackageValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid package ID."),

  body("packageName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Package name cannot be empty.")
    .isLength({ max: 150 })
    .withMessage("Package name cannot exceed 150 characters."),

  body("medicineIds")
    .optional()
    .isArray({ min: 1 })
    .withMessage("At least one medicine must be selected."),

  body("medicineIds.*")
    .if(body("medicineIds").exists())
    .isMongoId()
    .withMessage("Every medicine ID must be a valid MongoDB ID."),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string.")
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description cannot exceed 500 characters."),
];

// Get package by ID validation
const packageIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid package ID."),
];

// Change package status validation
const packageStatusValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid package ID."),

  body("isActive")
    .exists()
    .withMessage("isActive is required.")
    .isBoolean()
    .withMessage("isActive must be true or false.")
    .toBoolean(),
];

// Get all packages validation
const getAllPackagesValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer.")
    .toInt(),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100.")
    .toInt(),

  query("search")
    .optional()
    .trim(),

  query("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be true or false.")
    .toBoolean(),
];

export {
  createPackageValidation,
  updatePackageValidation,
  packageIdValidation,
  packageStatusValidation,
  getAllPackagesValidation,
};