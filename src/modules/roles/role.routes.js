
import express from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validate.js";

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
  updateRoleValidation,
  validateRequest,
  asyncHandler(updateRoleController)
);

// Activate / deactivate role
roleRouter.patch(
  "/:id/status",
  roleStatusValidation,
  validateRequest,
  asyncHandler(updateRoleStatusController)
);

export { roleRouter };
