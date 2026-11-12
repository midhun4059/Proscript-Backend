
import { body,param } from "express-validator";

const createInitialAdminValidation = [
  body("fullName")
    .trim()
    .notEmpty()
    .withMessage("Full name is required"),

  body("email")
    .trim()
    .isEmail()
    .withMessage("Valid email is required"),

  body("password")
    .isString()
    .isLength({ min: 8 })
    .withMessage("Password must contain at least 8 characters"),
];

const createUserValidation = [
  body("fullName")
    .trim()
    .notEmpty()
    .withMessage("Full name is required"),

  body("email")
    .trim()
    .isEmail()
    .withMessage("Valid email is required"),

  body("password")
    .isString()
    .isLength({ min: 8 })
    .withMessage("Password must contain at least 8 characters"),

  body("roleId")
    .isMongoId()
    .withMessage("Valid role ID is required"),
];

const userIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid user ID"),
];

// Update user details
const updateUserValidation = [
  ...userIdValidation,

  body("fullName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Full name cannot be empty"),

  body("email")
    .optional()
    .trim()
    .isEmail()
    .withMessage("Valid email is required"),

  body("roleId")
    .optional()
    .isMongoId()
    .withMessage("Valid role ID is required"),
];

// Update user status
const updateUserStatusValidation = [
  ...userIdValidation,

  body("isActive")
    .exists()
    .withMessage("isActive is required")
    .bail()
    .isBoolean()
    .withMessage("isActive must be true or false"),
];


export {
  createInitialAdminValidation,
  createUserValidation,
  userIdValidation,
  updateUserValidation,
  updateUserStatusValidation,
};
