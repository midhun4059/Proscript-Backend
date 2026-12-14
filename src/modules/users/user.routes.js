import express from "express";

import {
  createInitialAdminController,
  createUserController,
  getAllUsersController,
  getUserByIdController,
  updateUserController,
  updateUserStatusController,
} from "./user.controller.js";

import {
  createInitialAdminValidation,
  createUserValidation,
  userIdValidation,
  updateUserValidation,
  updateUserStatusValidation,
} from "./user.validation.js";

import { validateRequest } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { requirePermission } from "../../middleware/requirePermission.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = express.Router();

// Initial administrator creation
router.post(
  "/bootstrap",
  createInitialAdminValidation,
  validateRequest,
  asyncHandler(createInitialAdminController)
);

// Authentication required for all remaining routes
router.use(authenticate);

// Create User - Super Admin only
router.post(
  "/",
  authorizeRoles("Super Admin"),
  createUserValidation,
  validateRequest,
  asyncHandler(createUserController)
);

// View Users - Permission based
router.get(
  "/",
    authorizeRoles("Super Admin","Front Office"),
  requirePermission("user_management", "user_table"),
  asyncHandler(getAllUsersController)
);

// View User - Permission based
router.get(
  "/:id",
  requirePermission("user_management", "user_view_by_id"),
  userIdValidation,
  validateRequest,
  asyncHandler(getUserByIdController)
);

// Update User - Super Admin only
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  updateUserValidation,
  validateRequest,
  asyncHandler(updateUserController)
);

// Activate / Deactivate User - Super Admin only
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin"),
  updateUserStatusValidation,
  validateRequest,
  asyncHandler(updateUserStatusController)
);

export { router as userRouter };