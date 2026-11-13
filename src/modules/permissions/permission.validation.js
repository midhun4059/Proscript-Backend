
import { body, param } from "express-validator";

const roleIdValidation = [
  param("roleId")
    .isMongoId()
    .withMessage("A valid role ID is required"),
];

const updatePermissionsValidation = [
  ...roleIdValidation,

  body("permissions")
    .isArray()
    .withMessage("Permissions must be an array"),

  body("permissions.*.moduleId")
    .isMongoId()
    .withMessage("A valid module ID is required"),

  body("permissions.*.componentId")
    .isMongoId()
    .withMessage("A valid component ID is required"),

  body("permissions.*.isEnabled")
    .isBoolean()
    .withMessage("isEnabled must be true or false"),
];

export {
  roleIdValidation,
  updatePermissionsValidation,
};
