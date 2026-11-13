
import { body, param } from "express-validator";

const createRoleValidation = [
  body("roleName")
    .trim()
    .notEmpty()
    .withMessage("Role name is required")
    .isLength({ min: 2, max: 50 })
    .withMessage("Role name must be between 2 and 50 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .trim()
    .isLength({ max: 250 })
    .withMessage("Description cannot exceed 250 characters"),

  body("defaultPageModuleId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid default page module ID"),
];

const updateRoleValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid role ID"),

  body("roleName")
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Role name must be between 2 and 50 characters"),

  body("description")
    .optional()
    .isString()
    .withMessage("Description must be a string")
    .trim()
    .isLength({ max: 250 })
    .withMessage("Description cannot exceed 250 characters"),

  body("defaultPageModuleId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid default page module ID"),
];

const roleIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid role ID"),
];

const roleStatusValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid role ID"),

  body("isActive")
    .isBoolean()
    .withMessage("isActive must be true or false"),
];

export {
  createRoleValidation,
  updateRoleValidation,
  roleIdValidation,
  roleStatusValidation,
};
