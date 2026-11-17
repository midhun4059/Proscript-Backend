import { body, param } from "express-validator";

// --------------------------------------------------
// ROLE ID VALIDATION
// --------------------------------------------------

const roleIdValidation = [
  param("roleId")
    .isMongoId()
    .withMessage("A valid role ID is required"),
];

// --------------------------------------------------
// SHARED PERMISSION ITEM VALIDATION
// --------------------------------------------------

const permissionItemsValidation = [
  body("permissions")
    .isArray({ min: 1 })
    .withMessage("At least one permission must be provided"),

  body("permissions.*.moduleId")
    .isMongoId()
    .withMessage("A valid module ID is required"),

  body("permissions.*.componentId")
    .isMongoId()
    .withMessage("A valid component ID is required"),

  body("permissions.*.isEnabled")
    .custom((value) => typeof value === "boolean")
    .withMessage("isEnabled must be a boolean value"),
];

// --------------------------------------------------
// POST VALIDATION
// --------------------------------------------------

const createPermissionsValidation = [
  ...roleIdValidation,
  ...permissionItemsValidation,
];

// --------------------------------------------------
// PATCH VALIDATION
// --------------------------------------------------

const updatePermissionsValidation = [
  ...roleIdValidation,
  ...permissionItemsValidation,
];

export {
  roleIdValidation,
  createPermissionsValidation,
  updatePermissionsValidation,
};