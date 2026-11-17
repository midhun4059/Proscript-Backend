import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

import {
  getPermissionRolesController,
  getRolePermissionsController,
  createRolePermissionsController,
  updateRolePermissionsController,
} from "./permission.controller.js";

import {
  roleIdValidation,
  createPermissionsValidation,
  updatePermissionsValidation,
} from "./permission.validation.js";

const router = Router();

// All permission routes require authentication.
router.use(authenticate);

// Only Super Admin can manage permissions.
router.use(authorizeRoles("Super Admin"));

// List roles and their permission configuration status.
router.get(
  "/roles",
  asyncHandler(getPermissionRolesController)
);

// Get menus and components for a particular role.
router.get(
  "/roles/:roleId",
  roleIdValidation,
  validateRequest,
  asyncHandler(getRolePermissionsController)
);

// Create initial permission configuration.
router.post(
  "/roles/:roleId",
  createPermissionsValidation,
  validateRequest,
  asyncHandler(createRolePermissionsController)
);

// Update modified components only.
router.patch(
  "/roles/:roleId",
  updatePermissionsValidation,
  validateRequest,
  asyncHandler(updateRolePermissionsController)
);

export { router as permissionRouter };