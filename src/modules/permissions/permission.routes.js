
import { Router } from "express";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

import {
  getPermissionRolesController,
  getRolePermissionsController,
  updateRolePermissionsController,
} from "./permission.controller.js";

import {
  roleIdValidation,
  updatePermissionsValidation,
} from "./permission.validation.js";

const router = Router();

// All permission management endpoints require authentication
// and Super Admin access.
router.use(authenticate);
router.use(authorizeRoles("Super Admin"));

// GET /api/permissions/roles
router.get(
  "/roles",
  asyncHandler(getPermissionRolesController)
);

// GET /api/permissions/roles/:roleId
router.get(
  "/roles/:roleId",
  roleIdValidation,
  validateRequest,
  asyncHandler(getRolePermissionsController)
);

// PATCH /api/permissions/roles/:roleId
router.patch(
  "/roles/:roleId",
  updatePermissionsValidation,
  validateRequest,
  asyncHandler(updateRolePermissionsController)
);

export { router as permissionRouter };
