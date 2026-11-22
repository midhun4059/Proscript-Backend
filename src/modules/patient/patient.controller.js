
import {
  createNewPatient,
  getAllPatients,
  getPatientById,
  updatePatientById,
  changePatientStatus,
  removePatient,
} from "./patient.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// CREATE PATIENT
async function createPatientController(request, response) {
  const patient = await createNewPatient(
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Patient created successfully",
    patient,
    HTTP_STATUS.CREATED
  );
}

// GET ALL PATIENTS
async function getAllPatientsController(request, response) {
  const result = await getAllPatients(request.query);

  return sendSuccess(
    response,
    "Patients fetched successfully",
    result,
    HTTP_STATUS.OK
  );
}

// GET PATIENT BY ID
async function getPatientByIdController(request, response) {
  const patient = await getPatientById(request.params.id);

  return sendSuccess(
    response,
    "Patient fetched successfully",
    patient,
    HTTP_STATUS.OK
  );
}

// UPDATE PATIENT
async function updatePatientController(request, response) {
  const patient = await updatePatientById(
    request.params.id,
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Patient updated successfully",
    patient,
    HTTP_STATUS.OK
  );
}

// ACTIVATE / DEACTIVATE PATIENT
async function updatePatientStatusController(request, response) {
  const patient = await changePatientStatus(
    request.params.id,
    request.body.isActive,
    request.user.sub
  );

  return sendSuccess(
    response,
    `Patient ${request.body.isActive ? "activated" : "deactivated"} successfully`,
    patient,
    HTTP_STATUS.OK
  );
}

// DELETE PATIENT
async function deletePatientController(request, response) {
  const result = await removePatient(
    request.params.id,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Patient deleted successfully",
    result,
    HTTP_STATUS.OK
  );
}

export {
  createPatientController,
  getAllPatientsController,
  getPatientByIdController,
  updatePatientController,
  updatePatientStatusController,
  deletePatientController,
};
