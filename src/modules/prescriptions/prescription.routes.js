import { Router } from "express";

import {
  createPrescriptionController,
  getAllPrescriptionsController,
  getPrescriptionHistoryController,
  getPrescriptionByIdController,
  updatePrescriptionController,
  deletePrescriptionController,
} from "./prescription.controller.js";

import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

import {
  createPrescriptionValidation,
  updatePrescriptionValidation,
  prescriptionIdValidation,
  deletePrescriptionValidation,
  getAllPrescriptionsValidation,
  prescriptionHistoryValidation,
} from "./prescription.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { requirePermission } from "../../middleware/requirePermission.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// All prescription routes require authentication.
router.use(authenticate);

const ALLOWED_ROLES = ["Super Admin", "Doctor", "Front Office"];

const PRESCRIPTION_MODULE_KEY = "prescription_management";

// Existing Prescription Management permission components.
const LIST_COMPONENT_KEY = "prescription_table";
const VIEW_COMPONENT_KEY = "prescription_view";
const CREATE_COMPONENT_KEY = "prescription_actions";
const EDIT_COMPONENT_KEY = "prescription_edit";

const WRITE_FIELDS = [
  "patientId",
  "doctorId",
  "appointmentId",
  "symptoms",
  "notes",
  "diagnosis",
  "investigations",
  "radiology",
  "consultations",
  "generalAdvice",
  "medications",
  "supplements",
  "prescriptionStatus",
  "followUpDate",
];

// CREATE PRESCRIPTION
router.post(
  "/",
  authorizeRoles(...ALLOWED_ROLES),
  requirePermission(PRESCRIPTION_MODULE_KEY, CREATE_COMPONENT_KEY),
  rejectUnknownFields(WRITE_FIELDS),
  createPrescriptionValidation,
  validateRequest,
  asyncHandler(createPrescriptionController)
);

// GET ALL PRESCRIPTIONS
router.get(
  "/",
  authorizeRoles(...ALLOWED_ROLES),
  requirePermission(PRESCRIPTION_MODULE_KEY, LIST_COMPONENT_KEY),
  getAllPrescriptionsValidation,
  validateRequest,
  asyncHandler(getAllPrescriptionsController)
);

// GET PATIENT PRESCRIPTION HISTORY
router.get(
  "/patient/:patientId/history",
  authorizeRoles(...ALLOWED_ROLES),
  requirePermission(PRESCRIPTION_MODULE_KEY, VIEW_COMPONENT_KEY),
  prescriptionHistoryValidation,
  validateRequest,
  asyncHandler(getPrescriptionHistoryController)
);

// GET PRESCRIPTION BY ID
router.get(
  "/:id",
  authorizeRoles(...ALLOWED_ROLES),
  requirePermission(PRESCRIPTION_MODULE_KEY, VIEW_COMPONENT_KEY),
  prescriptionIdValidation,
  validateRequest,
  asyncHandler(getPrescriptionByIdController)
);

// UPDATE PRESCRIPTION
// Only Super Admin can change a prescription after it is created.
// No role is expected to have the prescription_edit permission.
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  requirePermission(PRESCRIPTION_MODULE_KEY, EDIT_COMPONENT_KEY),
  rejectUnknownFields(WRITE_FIELDS),
  updatePrescriptionValidation,
  validateRequest,
  asyncHandler(updatePrescriptionController)
);

// DELETE PRESCRIPTION (SOFT DELETE)
// Deletion is also treated as a change, so only Super Admin can do it.
router.delete(
  "/:id",
  authorizeRoles("Super Admin"),
  requirePermission(PRESCRIPTION_MODULE_KEY, EDIT_COMPONENT_KEY),
  deletePrescriptionValidation,
  validateRequest,
  asyncHandler(deletePrescriptionController)
);

export { router as prescriptionRoutes };
