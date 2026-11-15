
import express from "express";

import {
  createMenuController,
  getAllMenusController,
  getMenuByIdController,
  updateMenuController,
  updateMenuStatusController,
} from "./menu.controller.js";

import {
  createMenuValidation,
  updateMenuValidation,
  updateMenuStatusValidation,
  getMenuByIdValidation,
} from "./menu.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = express.Router();

// All menu-management routes require Super Admin
router.use(authenticate);
router.use(authorizeRoles("Super Admin"));

// Create menu with components
router.post(
  "/",
  createMenuValidation,
  validateRequest,
  asyncHandler(createMenuController)
);

// Get all menus
router.get(
  "/",
  asyncHandler(getAllMenusController)
);

// Get one menu
router.get(
  "/:id",
  getMenuByIdValidation,
  validateRequest,
  asyncHandler(getMenuByIdController)
);

// Update menu and components
router.patch(
  "/:id",
  updateMenuValidation,
  validateRequest,
  asyncHandler(updateMenuController)
);

// Activate / deactivate menu
router.patch(
  "/:id/status",
  updateMenuStatusValidation,
  validateRequest,
  asyncHandler(updateMenuStatusController)
);

export { router as menuRouter };
