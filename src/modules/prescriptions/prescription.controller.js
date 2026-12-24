import {
  createNewPrescription,
  getAllPrescriptions,
  getPatientPrescriptionHistory,
  getPrescriptionById,
  updatePrescriptionById,
  removePrescription,
} from "./prescription.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// CREATE PRESCRIPTION
async function createPrescriptionController(request, response) {
  const result = await createNewPrescription(
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Prescription created successfully",
    result,
    HTTP_STATUS.CREATED
  );
}

// GET ALL PRESCRIPTIONS
async function getAllPrescriptionsController(request, response) {
  const result = await getAllPrescriptions(request.query);

  return sendSuccess(
    response,
    "Prescriptions retrieved successfully",
    result,
    HTTP_STATUS.OK
  );
}

// GET PATIENT PRESCRIPTION HISTORY
async function getPrescriptionHistoryController(request, response) {
  const history = await getPatientPrescriptionHistory(
    request.params.patientId
  );

  return sendSuccess(
    response,
    "Prescription history fetched successfully",
    history,
    HTTP_STATUS.OK
  );
}

// GET PRESCRIPTION BY ID
async function getPrescriptionByIdController(request, response) {
  const prescription = await getPrescriptionById(
    request.params.id
  );

  return sendSuccess(
    response,
    "Prescription retrieved successfully",
    prescription,
    HTTP_STATUS.OK
  );
}

// UPDATE PRESCRIPTION
async function updatePrescriptionController(request, response) {
  const prescription = await updatePrescriptionById(
    request.params.id,
    request.body,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Prescription updated successfully",
    prescription,
    HTTP_STATUS.OK
  );
}

// DELETE PRESCRIPTION (SOFT DELETE)
async function deletePrescriptionController(request, response) {
  const result = await removePrescription(
    request.params.id,
    request.user.sub
  );

  return sendSuccess(
    response,
    "Prescription deleted successfully",
    result,
    HTTP_STATUS.OK
  );
}

export {
  createPrescriptionController,
  getAllPrescriptionsController,
  getPrescriptionHistoryController,
  getPrescriptionByIdController,
  updatePrescriptionController,
  deletePrescriptionController,
};
