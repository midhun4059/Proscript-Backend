import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  createPackage,
  findAllPackages,
  findPackageById,
  findPackageDocumentById,
  findMedicinesByIds,
  updatePackageById,
  updatePackageStatus,
} from "./package.repository.js";

const HTTP_STATUS = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
};

// Validate medicine IDs
async function validatePackageMedicines(medicineIds) {
  if (!Array.isArray(medicineIds) || medicineIds.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "A package must contain at least one medicine."
    );
  }

  const normalizedIds = medicineIds.map((id) => String(id));

  // Validate ObjectIds
  for (const id of normalizedIds) {
    if (!mongoose.isValidObjectId(id)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Invalid medicine ID: ${id}`
      );
    }
  }

  // Prevent duplicate medicines
  const uniqueIds = new Set(normalizedIds);

  if (uniqueIds.size !== normalizedIds.length) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Duplicate medicines are not allowed in a package."
    );
  }

  const medicines = await findMedicinesByIds(normalizedIds);

  const foundMedicineIds = new Set(
    medicines.map((medicine) => String(medicine._id))
  );

  const missingMedicineIds = normalizedIds.filter(
    (id) => !foundMedicineIds.has(id)
  );

  if (missingMedicineIds.length > 0) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      "One or more selected medicines do not exist.",
      missingMedicineIds
    );
  }

  const inactiveMedicines = medicines.filter(
    (medicine) => !medicine.isActive
  );

  if (inactiveMedicines.length > 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Inactive medicines cannot be added to a package.",
      inactiveMedicines.map((medicine) => ({
        medicineId: medicine._id,
        medicineName: medicine.medicineName,
      }))
    );
  }
}

// Create package
async function createNewPackage(data) {
  await validatePackageMedicines(data.medicineIds);

  return createPackage({
    packageName: data.packageName,
    medicineIds: data.medicineIds,
    description: data.description || "",
  });
}

// Get all packages
async function getAllPackages(query) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  if (page < 1 || limit < 1 || limit > 100) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Page must be at least 1 and limit must be between 1 and 100."
    );
  }

  return findAllPackages({
    search: query.search?.trim(),
    isActive: query.isActive,
    page,
    limit,
  });
}

// Get package by ID
async function getPackageById(packageId) {
  if (!mongoose.isValidObjectId(packageId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Invalid package ID."
    );
  }

  const packageData = await findPackageById(packageId);

  if (!packageData) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      "Package not found."
    );
  }

  return packageData;
}

// Update package
async function updatePackage(packageId, updateData) {
  if (!mongoose.isValidObjectId(packageId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Invalid package ID."
    );
  }

  const existingPackage =
    await findPackageDocumentById(packageId);

  if (!existingPackage) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      "Package not found."
    );
  }

  const allowedFields = [
    "packageName",
    "medicineIds",
    "description",
  ];

  const changes = {};

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(updateData, field)) {
      changes[field] = updateData[field];
    }
  }

  if (Object.keys(changes).length === 0) {
    return {
      changed: false,
      message: "No changes were provided.",
      package: await findPackageById(packageId),
    };
  }

  // Validate the final medicine list, including existing IDs
  // when medicineIds was not supplied.
if (Object.prototype.hasOwnProperty.call(changes, "medicineIds")) {
  await validatePackageMedicines(changes.medicineIds);
}

  // Check whether any actual changes were made
  let hasChanges = false;

  for (const [field, value] of Object.entries(changes)) {
    const oldValue = existingPackage[field];

    if (field === "medicineIds") {
      const oldIds = oldValue.map((id) => String(id));
      const newIds = value.map((id) => String(id));

      if (JSON.stringify(oldIds) !== JSON.stringify(newIds)) {
        hasChanges = true;
        break;
      }
    } else if (oldValue !== value) {
      hasChanges = true;
      break;
    }
  }

  if (!hasChanges) {
    return {
      changed: false,
      message: "No changes detected. Package remains unchanged.",
      package: await findPackageById(packageId),
    };
  }

  const updatedPackage = await updatePackageById(
    packageId,
    changes
  );

  return {
    changed: true,
    package: updatedPackage,
  };
}

// Change package status
async function changePackageStatus(packageId, isActive) {
  if (!mongoose.isValidObjectId(packageId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Invalid package ID."
    );
  }

  if (typeof isActive !== "boolean") {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "isActive must be a boolean."
    );
  }

  const existingPackage =
    await findPackageDocumentById(packageId);

  if (!existingPackage) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      "Package not found."
    );
  }

  if (existingPackage.isActive === isActive) {
    return {
      changed: false,
      message: `Package is already ${isActive ? "active" : "inactive"}.`,
      package: await findPackageById(packageId),
    };
  }

  const updatedPackage = await updatePackageStatus(
    packageId,
    isActive
  );

  return {
    changed: true,
    package: updatedPackage,
  };
}

export {
  createNewPackage,
  getAllPackages,
  getPackageById,
  updatePackage,
  changePackageStatus,
};