
import express from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validate.js";
import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

import {
  createRoleController,
  getAllRolesController,
  getRoleByIdController,
  updateRoleController,
  updateRoleStatusController,
} from "./role.controller.js";

import {
  createRoleValidation,
  updateRoleValidation,
  roleIdValidation,
  roleStatusValidation,
} from "./role.validation.js";

const roleRouter = express.Router();

// Every route below requires Super Admin authentication
roleRouter.use(authenticate);
roleRouter.use(authorizeRoles("Super Admin"));

// Create custom role
roleRouter.post(
  "/",
  createRoleValidation,
  rejectUnknownFields([
    "roleName",
    "description",
    "defaultPageModuleId",
  ]),
  validateRequest,
  asyncHandler(createRoleController)
);

// Get all roles
roleRouter.get(
  "/",
  asyncHandler(getAllRolesController)
);

// Get role by ID
roleRouter.get(
  "/:id",
  roleIdValidation,
  validateRequest,
  asyncHandler(getRoleByIdController)
);

// Update role
roleRouter.patch(
  "/:id",
  rejectUnknownFields([
    "roleName",
    "description",
    "defaultPageModuleId",
  ]),
  updateRoleValidation,
  validateRequest,
  asyncHandler(updateRoleController)
);

// Activate / deactivate role
roleRouter.patch(
  "/:id/status",
  rejectUnknownFields(["isActive"]),
  roleStatusValidation,
  validateRequest,
  asyncHandler(updateRoleStatusController)
);

export { roleRouter };
