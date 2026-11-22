
import {
  createDoctor,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
  updateDoctorStatus,
} from "./doctor.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";


// CREATE DOCTOR
async function createDoctorController(request, response) {
  const doctor = await createDoctor(
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Doctor created successfully",
    doctor,
    HTTP_STATUS.CREATED
  );
}


// GET ALL DOCTORS
async function getAllDoctorsController(request, response) {
  const result = await getAllDoctors(request.query);

  return sendSuccess(
    response,
    "Doctors retrieved successfully",
    result,
    HTTP_STATUS.OK
  );
}


// GET DOCTOR BY ID
async function getDoctorByIdController(request, response) {
  const doctor = await getDoctorById(request.params.id);

  return sendSuccess(
    response,
    "Doctor retrieved successfully",
    doctor,
    HTTP_STATUS.OK
  );
}


// UPDATE DOCTOR
async function updateDoctorController(request, response) {
  const doctor = await updateDoctor(
    request.params.id,
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Doctor updated successfully",
    doctor,
    HTTP_STATUS.OK
  );
}


// ACTIVATE / DEACTIVATE DOCTOR
async function updateDoctorStatusController(request, response) {
  const doctor = await updateDoctorStatus(
    request.params.id,
    request.body.isActive,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Doctor status updated successfully",
    doctor,
    HTTP_STATUS.OK
  );
}

export {
  createDoctorController,
  getAllDoctorsController,
  getDoctorByIdController,
  updateDoctorController,
  updateDoctorStatusController,
};
