import {
  createNewMedicine,
  getAllMedicines,
  getMedicineById,
  updateMedicine,
  changeMedicineStatus,
} from "./medicine.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// Create medicine
async function createMedicineController(request, response) {
  const medicine = await createNewMedicine(request.body);

  return sendSuccess(
    response,
    "Medicine created successfully.",
    medicine,
    HTTP_STATUS.CREATED
  );
}

// Get all medicines
async function getAllMedicinesController(request, response) {
  const result = await getAllMedicines(request.query);

  return sendSuccess(
    response,
    "Medicines retrieved successfully.",
    result,
    HTTP_STATUS.OK
  );
}

// Get medicine by ID
async function getMedicineByIdController(request, response) {
  const medicine = await getMedicineById(request.params.id);

  return sendSuccess(
    response,
    "Medicine retrieved successfully.",
    medicine,
    HTTP_STATUS.OK
  );
}

// Update medicine
async function updateMedicineController(request, response) {
  const result = await updateMedicine(request.params.id, request.body);

  return sendSuccess(
    response,
    result.changed
      ? "Medicine updated successfully."
      : result.message,
    result.changed ? result.medicine : {
      changed: false,
      medicine: result.medicine,
    },
    HTTP_STATUS.OK
  );
}

// Change medicine status
async function changeMedicineStatusController(request, response) {
  const result = await changeMedicineStatus(
    request.params.id,
    request.body.isActive
  );

  return sendSuccess(
    response,
    result.changed
      ? `Medicine ${request.body.isActive ? "activated" : "deactivated"} successfully.`
      : result.message,
    {
      changed: result.changed,
      medicine: result.medicine,
    },
    HTTP_STATUS.OK
  );
}

export {
  createMedicineController,
  getAllMedicinesController,
  getMedicineByIdController,
  updateMedicineController,
  changeMedicineStatusController,
};