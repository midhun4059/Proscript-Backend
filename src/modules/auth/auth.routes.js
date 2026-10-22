import express from "express";
import { loginValidation } from "./auth.validation.js";
import {
  loginController,
  refreshTokenController,
  logoutController,
} from "./auth.controller.js";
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

export { router as authRouter };
