import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  createMedicine,
  findAllMedicines,
  findMedicineById,
  findMedicineDocumentById,
  findStockItemById,
  updateMedicineById,
  updateMedicineStatus,
} from "./medicine.repository.js";

const HTTP_STATUS = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
};

// Validate medicine StockItem
async function validateMedicineStockItem(stockItemId) {
  if (!stockItemId) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "StockItem ID is required when medicine is available in clinic."
    );
  }

  if (!mongoose.isValidObjectId(stockItemId)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Invalid medicine StockItem ID."
    );
  }

  const stockItem = await findStockItemById(stockItemId);

  if (!stockItem) {
    throw new ApiError(
      HTTP_STATUS.NOT_FOUND,
      "Medicine StockItem not found."
    );
  }

  if (!stockItem.isActive) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Selected medicine StockItem is inactive."
    );
  }

  if (stockItem.itemCategory !== "MEDICINE") {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Selected StockItem must have MEDICINE category."
    );
  }

  return stockItem;
}

// Validate consumables
async function validateConsumables(consumables = []) {
  if (!Array.isArray(consumables)) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Consumables must be an array."
    );
  }

  const seenIds = new Set();

  for (const consumable of consumables) {
    const { stockItemId, quantityPerAdministration } = consumable;

    if (!mongoose.isValidObjectId(stockItemId)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Invalid consumable StockItem ID."
      );
    }

    if (
      typeof quantityPerAdministration !== "number" ||
      !Number.isFinite(quantityPerAdministration) ||
      quantityPerAdministration <= 0
    ) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Consumable quantityPerAdministration must be greater than zero."
      );
    }

    const normalizedId = String(stockItemId);

    if (seenIds.has(normalizedId)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        "Duplicate consumable StockItem IDs are not allowed."
      );
    }

    seenIds.add(normalizedId);

    const stockItem = await findStockItemById(stockItemId);

    if (!stockItem) {
      throw new ApiError(
        HTTP_STATUS.NOT_FOUND,
        `Consumable StockItem not found: ${stockItemId}`
      );
    }

    if (!stockItem.isActive) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `${stockItem.itemName} is inactive and cannot be selected as a consumable.`
      );
    }

    if (stockItem.itemCategory !== "CONSUMABLE") {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `${stockItem.itemName} must have CONSUMABLE category.`
      );
    }
  }
}

// Prepare medicine data and validate links
async function prepareMedicineData(data) {
  const preparedData = { ...data };

  if (preparedData.isAvailableInClinic === true) {
    await validateMedicineStockItem(preparedData.stockItemId);

    if (preparedData.consumables !== undefined) {
      await validateConsumables(preparedData.consumables);
    } else {
      preparedData.consumables = [];
    }
  } else {
    // Do not retain a medicine stock link or consumables when clinic
    // availability is false.
    preparedData.stockItemId = null;
    preparedData.consumables = [];
  }

  return preparedData;
}

// Create medicine
async function createNewMedicine(data) {
  const preparedData = await prepareMedicineData(data);

  const medicine = await createMedicine(preparedData);

  return medicine;
}

// Get all medicines
async function getAllMedicines(query) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  if (page < 1 || limit < 1 || limit > 100) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "Page must be at least 1 and limit must be between 1 and 100."
    );
  }

  return findAllMedicines({
    search: query.search?.trim(),
    medicineType: query.medicineType?.trim().toUpperCase(),
    isActive: query.isActive,
    isAvailableInClinic: query.isAvailableInClinic,
    page,
    limit,
  });
}

// Get medicine by ID
async function getMedicineById(medicineId) {
  if (!mongoose.isValidObjectId(medicineId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid medicine ID.");
  }

  const medicine = await findMedicineById(medicineId);

  if (!medicine) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Medicine not found.");
  }

  return medicine;
}

// Update medicine
async function updateMedicine(medicineId, updateData) {
  if (!mongoose.isValidObjectId(medicineId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid medicine ID.");
  }

  const existingMedicine = await findMedicineDocumentById(medicineId);

  if (!existingMedicine) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Medicine not found.");
  }

  const allowedFields = [
    "medicineName",
    "medicineType",
    "route",
    "isAvailableInClinic",
    "stockItemId",
    "consumables",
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
      medicine: await findMedicineById(medicineId),
    };
  }

  const finalIsAvailableInClinic =
    changes.isAvailableInClinic ?? existingMedicine.isAvailableInClinic;

  const finalStockItemId = Object.prototype.hasOwnProperty.call(
    changes,
    "stockItemId"
  )
    ? changes.stockItemId
    : existingMedicine.stockItemId;

  if (finalIsAvailableInClinic === true) {
    await validateMedicineStockItem(finalStockItemId);
    changes.stockItemId = finalStockItemId;

    if (changes.consumables !== undefined) {
      await validateConsumables(changes.consumables);
    }
  } else {
    changes.stockItemId = null;
    changes.consumables = [];
  }

  // Detect whether the supplied values actually change anything.
  let hasChanges = false;

  for (const [field, value] of Object.entries(changes)) {
    const oldValue = existingMedicine[field];

    if (field === "consumables") {
      const oldConsumables = (oldValue ?? []).map((item) => ({
        stockItemId: String(item.stockItemId),
        quantityPerAdministration: item.quantityPerAdministration,
      }));

      const newConsumables = value.map((item) => ({
        stockItemId: String(item.stockItemId),
        quantityPerAdministration: item.quantityPerAdministration,
      }));

      if (
        JSON.stringify(oldConsumables) !== JSON.stringify(newConsumables)
      ) {
        hasChanges = true;
        break;
      }
    } else if (field === "stockItemId") {
      if (String(oldValue || "") !== String(value || "")) {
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
      message: "No changes detected. Medicine remains unchanged.",
      medicine: await findMedicineById(medicineId),
    };
  }

  const medicine = await updateMedicineById(medicineId, changes);

  return {
    changed: true,
    medicine,
  };
}

// Change medicine status
async function changeMedicineStatus(medicineId, isActive) {
  if (!mongoose.isValidObjectId(medicineId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid medicine ID.");
  }

  if (typeof isActive !== "boolean") {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      "isActive must be a boolean value."
    );
  }

  const existingMedicine = await findMedicineDocumentById(medicineId);

  if (!existingMedicine) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Medicine not found.");
  }

  if (existingMedicine.isActive === isActive) {
    return {
      changed: false,
      message: `Medicine is already ${isActive ? "active" : "inactive"}.`,
      medicine: existingMedicine,
    };
  }

  const medicine = await updateMedicineStatus(medicineId, isActive);

  return {
    changed: true,
    medicine,
  };
}

export {
  createNewMedicine,
  getAllMedicines,
  getMedicineById,
  updateMedicine,
  changeMedicineStatus,
};