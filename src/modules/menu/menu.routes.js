
import express from "express";

import {
  createMenuController,
  getAllMenusController,
  getMenuByIdController,
  updateMenuController,
  updateMenuStatusController,
  getComponentDeletionImpactController,
  deleteMenuComponentController,
} from "./menu.controller.js";

import {
  createMenuValidation,
  updateMenuValidation,
  updateMenuStatusValidation,
  getMenuByIdValidation,
  componentParamsValidation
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

// Preview component deletion impact
router.get(
  "/:menuId/components/:componentId/deletion-impact",
  componentParamsValidation,
  validateRequest,
  asyncHandler(getComponentDeletionImpactController)
);

// Delete component and its related permissions
router.delete(
  "/:menuId/components/:componentId",
  componentParamsValidation,
  validateRequest,
  asyncHandler(deleteMenuComponentController)
);

export { router as menuRouter };
