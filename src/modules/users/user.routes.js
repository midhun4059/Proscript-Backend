
import express from "express";

import {
  createInitialAdminController,
  createUserController,
} from "./user.controller.js";

import {
  createInitialAdminValidation,
  createUserValidation,
} from "./user.validation.js";

import { validateRequest } from "../../middleware/validate.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = express.Router();

// First administrator creation
router.post(
  "/bootstrap",
  createInitialAdminValidation,
  validateRequest,
  asyncHandler(createInitialAdminController)
);

// Create additional users
router.post(
  "/",
  authenticate,
  authorize(["Super Admin"]),
  createUserValidation,
  validateRequest,
  asyncHandler(createUserController)
);

export { router as userRouter };
