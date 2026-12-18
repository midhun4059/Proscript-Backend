import express from "express";

import {
  createPackageController,
  getAllPackagesController,
  getPackageByIdController,
  updatePackageController,
  changePackageStatusController,
} from "./package.controller.js";

import { getPackageOverviewController } from "./overview/overview.controller.js";

import {
  createPackageValidation,
  updatePackageValidation,
  packageIdValidation,
  packageStatusValidation,
  getAllPackagesValidation,
} from "./package.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

const router = express.Router();

router.use(authenticate);

// Create package - Super Admin
router.post(
  "/",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "packageName",
    "medicineIds",
    "description",
  ]),
  createPackageValidation,
  validateRequest,
  asyncHandler(createPackageController)
);

// Get all packages
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllPackagesValidation,
  validateRequest,
  asyncHandler(getAllPackagesController)
);

// Get package overview counts
router.get(
  "/overview",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  asyncHandler(getPackageOverviewController)
);

// Get package by ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  packageIdValidation,
  validateRequest,
  asyncHandler(getPackageByIdController)
);

// Update package - Super Admin
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "packageName",
    "medicineIds",
    "description",
  ]),
  updatePackageValidation,
  validateRequest,
  asyncHandler(updatePackageController)
);

// Activate / Deactivate package - Super Admin
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin"),
  rejectUnknownFields(["isActive"]),
  packageStatusValidation,
  validateRequest,
  asyncHandler(changePackageStatusController)
);

export default router;