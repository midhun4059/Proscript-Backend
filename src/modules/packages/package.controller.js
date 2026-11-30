import {
  createNewPackage,
  getAllPackages,
  getPackageById,
  updatePackage,
  changePackageStatus,
} from "./package.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// Create package
async function createPackageController(request, response) {
  const packageData = await createNewPackage(request.body);

  return sendSuccess(
    response,
    "Package created successfully.",
    packageData,
    HTTP_STATUS.CREATED
  );
}

// Get all packages
async function getAllPackagesController(request, response) {
  const result = await getAllPackages(request.query);

  return sendSuccess(
    response,
    "Packages retrieved successfully.",
    result,
    HTTP_STATUS.OK
  );
}

// Get package by ID
async function getPackageByIdController(request, response) {
  const packageData = await getPackageById(request.params.id);

  return sendSuccess(
    response,
    "Package retrieved successfully.",
    packageData,
    HTTP_STATUS.OK
  );
}

// Update package
async function updatePackageController(request, response) {
  const result = await updatePackage(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    result.changed
      ? "Package updated successfully."
      : result.message,
    {
      changed: result.changed,
      package: result.package,
    },
    HTTP_STATUS.OK
  );
}

// Change package status
async function changePackageStatusController(request, response) {
  const result = await changePackageStatus(
    request.params.id,
    request.body.isActive
  );

  return sendSuccess(
    response,
    result.changed
      ? `Package ${request.body.isActive ? "activated" : "deactivated"} successfully.`
      : result.message,
    {
      changed: result.changed,
      package: result.package,
    },
    HTTP_STATUS.OK
  );
}

export {
  createPackageController,
  getAllPackagesController,
  getPackageByIdController,
  updatePackageController,
  changePackageStatusController,
};