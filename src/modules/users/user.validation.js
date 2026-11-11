
import { body } from "express-validator";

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

  // body("roleId")
  //   .isMongoId()
  //   .withMessage("Valid role ID is required"),
];

export {
  createInitialAdminValidation,
  createUserValidation,
};
