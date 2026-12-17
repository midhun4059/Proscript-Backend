import {
  createNewAppointment,
  getAllAppointments,
  getAppointmentById,
  updateAppointmentById,
  changeAppointmentStatus,
  removeAppointment,
} from "./appointment.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// CREATE APPOINTMENT
async function createAppointmentController(request, response) {
  const result = await createNewAppointment(
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Appointment created successfully",
    result,
    HTTP_STATUS.CREATED
  );
}

// GET ALL APPOINTMENTS
async function getAllAppointmentsController(request, response) {
  const result = await getAllAppointments(request.query);

  return sendSuccess(
    response,
    "Appointments retrieved successfully",
    result,
    HTTP_STATUS.OK
  );
}

// GET APPOINTMENT BY ID
async function getAppointmentByIdController(request, response) {
  const appointment = await getAppointmentById(
    request.params.id
  );

  return sendSuccess(
    response,
    "Appointment retrieved successfully",
    appointment,
    HTTP_STATUS.OK
  );
}

// UPDATE APPOINTMENT
async function updateAppointmentController(request, response) {
  const appointment = await updateAppointmentById(
    request.params.id,
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Appointment updated successfully",
    appointment,
    HTTP_STATUS.OK
  );
}

// UPDATE APPOINTMENT STATUS
async function updateAppointmentStatusController(
  request,
  response
) {
  const appointment = await changeAppointmentStatus(
    request.params.id,
    request.body.appointmentStatus,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Appointment status updated successfully",
    appointment,
    HTTP_STATUS.OK
  );
}

// DELETE APPOINTMENT
async function deleteAppointmentController(request, response) {
  const result = await removeAppointment(
    request.params.id,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Appointment deleted successfully",
    result,
    HTTP_STATUS.OK
  );
}

export {
  createAppointmentController,
  getAllAppointmentsController,
  getAppointmentByIdController,
  updateAppointmentController,
  updateAppointmentStatusController,
  deleteAppointmentController,
};