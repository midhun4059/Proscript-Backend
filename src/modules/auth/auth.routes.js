import express from "express";
import { loginValidation } from "./auth.validation.js";
import {
  loginController,
  refreshTokenController,
  logoutController,
  mePermissionsController,
} from "./auth.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { validateRequest } from "../../middleware/validate.js";

const router = express.Router();

router.post(
  "/login",
  loginValidation,
  validateRequest,
asyncHandler(loginController),
);

router.post("/refresh-token", asyncHandler(refreshTokenController));

router.post("/logout", asyncHandler(logoutController));

// The signed-in user's effective permissions. Only authentication is
// required; all other permission-management routes remain Super Admin only.
router.get(
  "/me/permissions",
  authenticate,
  asyncHandler(mePermissionsController),
);

export { router as authRouter };
