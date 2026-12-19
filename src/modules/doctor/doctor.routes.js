
import { Router } from "express";

import {
  createDoctorController,
  getAllDoctorsController,
  getDoctorByIdController,
  updateDoctorController,
  updateDoctorStatusController,
} from "./doctor.controller.js";

import {
  createDoctorValidation,
  doctorIdValidation,
  updateDoctorValidation,
  getAllDoctorsValidation,
  updateDoctorStatusValidation,
} from "./doctor.validation.js";

import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// All doctor routes require authentication
router.use(authenticate);


// CREATE DOCTOR
router.post(
  "/",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "userId",
    "registrationNumber",
    "qualification",
    "specialization",
    "phoneNumber",
    "signatureUrl",
    "consultationFee",
    "weeklyAvailability",
  ]),
  createDoctorValidation,
  validateRequest,
  asyncHandler(createDoctorController)
);


// GET ALL DOCTORS
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllDoctorsValidation,
  validateRequest,
  asyncHandler(getAllDoctorsController)
);


// GET DOCTOR BY ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  doctorIdValidation,
  validateRequest,
  asyncHandler(getDoctorByIdController)
);


// UPDATE DOCTOR
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "registrationNumber",
    "qualification",
    "specialization",
    "phoneNumber",
    "signatureUrl",
    "consultationFee",
    "weeklyAvailability",
  ]),
  updateDoctorValidation,
  validateRequest,
  asyncHandler(updateDoctorController)
);


// ACTIVATE / DEACTIVATE DOCTOR
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin"),
  rejectUnknownFields(["isActive"]),
  updateDoctorStatusValidation,
  validateRequest,
  asyncHandler(updateDoctorStatusController)
);

export { router as doctorRouter };
