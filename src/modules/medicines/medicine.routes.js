import express from "express";

import {
  createMedicineController,
  getAllMedicinesController,
  getMedicineByIdController,
  updateMedicineController,
  changeMedicineStatusController,
} from "./medicine.controller.js";

import { getMedicineOverviewController } from "./overview/overview.controller.js";

import {
  createMedicineValidation,
  updateMedicineValidation,
  medicineIdValidation,
  medicineStatusValidation,
  getAllMedicinesValidation,
} from "./medicine.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

const router = express.Router();

// All medicine routes require authentication
router.use(authenticate);

// Create medicine - Super Admin
router.post(
  "/",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "medicineName",
    "medicineType",
    "route",
    "isAvailableInClinic",
    "stockItemId",
    "consumables",
  ]),
  createMedicineValidation,
  validateRequest,
  asyncHandler(createMedicineController)
);

// Get all medicines - Super Admin, Doctor, Front Office
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllMedicinesValidation,
  validateRequest,
  asyncHandler(getAllMedicinesController)
);

// Get medicine overview counts - Super Admin, Doctor, Front Office
router.get(
  "/overview",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  asyncHandler(getMedicineOverviewController)
);

// Get medicine by ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  medicineIdValidation,
  validateRequest,
  asyncHandler(getMedicineByIdController)
);

// Update medicine - Super Admin
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "medicineName",
    "medicineType",
    "route",
    "isAvailableInClinic",
    "stockItemId",
    "consumables",
  ]),
  updateMedicineValidation,
  validateRequest,
  asyncHandler(updateMedicineController)
);

// Activate / Deactivate medicine - Super Admin
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin"),
  rejectUnknownFields(["isActive"]),
  medicineStatusValidation,
  validateRequest,
  asyncHandler(changeMedicineStatusController)
);

export default router;