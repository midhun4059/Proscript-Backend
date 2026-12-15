
import { Router } from "express";

import {
  createPatientController,
  getAllPatientsController,
  getPatientByIdController,
  updatePatientController,
  updatePatientStatusController,
  deletePatientController,
} from "./patient.controller.js";

import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

import {
  createPatientValidation,
  updatePatientValidation,
  getPatientByIdValidation,
  getAllPatientsValidation,
  updatePatientStatusValidation,
  deletePatientValidation,
} from "./patient.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// All patient routes require authentication.
router.use(authenticate);

// CREATE PATIENT
router.post(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  createPatientValidation,
  validateRequest,
  asyncHandler(createPatientController)
);

// GET ALL PATIENTS
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllPatientsValidation,
  validateRequest,
  asyncHandler(getAllPatientsController)
);

// GET PATIENT BY ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getPatientByIdValidation,
  validateRequest,
  asyncHandler(getPatientByIdController)
);

// UPDATE PATIENT
router.patch(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  rejectUnknownFields([
    "fullName",
    "dateOfBirth",
    "age",
    "gender",
    "phoneNumber",
    "address",
    "diagnosis",
    "contacts",
  ]),
  updatePatientValidation,
  validateRequest,
  asyncHandler(updatePatientController)
);

// ACTIVATE / DEACTIVATE PATIENT
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  rejectUnknownFields(["isActive"]),
  updatePatientStatusValidation,
  validateRequest,
  asyncHandler(updatePatientStatusController)
);

 // DELETE PATIENT   .This route is just added dont use it becasue it can make complex in linked patients data. It is better to deactivate the patient instead of deleting it.
router.delete(
  "/:id",
  authorizeRoles("Super Admin"),
  deletePatientValidation,
  validateRequest,
  asyncHandler(deletePatientController)
);

export  {router as patientRoutes};
