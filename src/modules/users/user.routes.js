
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
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = express.Router();

// First administrator creation
router.post(
  "/bootstrap",
  createInitialAdminValidation,
  validateRequest,
  asyncHandler(createInitialAdminController)
);

// All routes below require Super Admin authentication
router.use(authenticate);
router.use(authorizeRoles("Super Admin"));


// Create user
router.post(
  "/",
  createUserValidation,
  validateRequest,
  asyncHandler(createUserController)
);

// Get all users
router.get(
  "/",
  asyncHandler(getAllUsersController)
);

// Get user by ID
router.get(
  "/:id",
  userIdValidation,
  validateRequest,
  asyncHandler(getUserByIdController)
);

// Activate / Deactivate user
router.patch(
  "/:id/status",
  updateUserStatusValidation,
  validateRequest,
  asyncHandler(updateUserStatusController)
);

// Update user details
router.patch(
  "/:id",
  updateUserValidation,
  validateRequest,
  asyncHandler(updateUserController)
);

export { router as userRouter };
