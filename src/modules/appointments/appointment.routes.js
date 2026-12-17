import { Router } from "express";

import {
  createAppointmentController,
  getAllAppointmentsController,
  getAppointmentByIdController,
  updateAppointmentController,
  updateAppointmentStatusController,
  deleteAppointmentController,
} from "./appointment.controller.js";

import { rejectUnknownFields } from "../../middleware/rejectUnknownFields.js";

import {
  createAppointmentValidation,
  updateAppointmentValidation,
  updateAppointmentStatusValidation,
  getAllAppointmentsValidation,
  appointmentIdValidation,
  deleteAppointmentValidation,
} from "./appointment.validation.js";

import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRoles } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

// CREATE APPOINTMENT
router.post(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  rejectUnknownFields([
    "patientId",
    "doctorId",
    "appointmentDate",
    "appointmentTime",
    "appointmentType",
    "disease",
    "severityRating",
  ]),
  createAppointmentValidation,
  validateRequest,
  asyncHandler(createAppointmentController)
);

// GET ALL APPOINTMENTS
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllAppointmentsValidation,
  validateRequest,
  asyncHandler(getAllAppointmentsController)
);

// GET APPOINTMENT BY ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  appointmentIdValidation,
  validateRequest,
  asyncHandler(getAppointmentByIdController)
);

// UPDATE APPOINTMENT
router.patch(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  rejectUnknownFields([
    "patientId",
    "doctorId",
    "appointmentDate",
    "appointmentTime",
    "appointmentType",
    "disease",
    "severityRating",
  ]),
  updateAppointmentValidation,
  validateRequest,
  asyncHandler(updateAppointmentController)
);

// UPDATE APPOINTMENT STATUS
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  rejectUnknownFields(["appointmentStatus"]),
  updateAppointmentStatusValidation,
  validateRequest,
  asyncHandler(updateAppointmentStatusController)
);

// DELETE APPOINTMENT (SOFT DELETE)
router.delete(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  deleteAppointmentValidation,
  validateRequest,
  asyncHandler(deleteAppointmentController)
);

export { router as appointmentRoutes };