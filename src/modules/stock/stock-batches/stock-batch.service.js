import mongoose from "mongoose";

import { ApiError } from "../../../utils/apiError.js";

import {
  findStockItemById,
  findStockBatchByIdentity,
  createStockBatch,
  findAllStockBatches,
  countStockBatches,
  findStockBatchById,
  updateStockBatch,
} from "./stock-batch.repository.js";


// Validate MongoDB ObjectId.
function validateObjectId(id, fieldName = "ID") {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${fieldName}`);
  }
}


// Normalize batch number.
function normalizeBatchNumber(batchNumber) {
  return batchNumber.trim().toUpperCase();
}


// Convert date input into Date.
function parseDate(value, fieldName) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `Invalid ${fieldName}`);
  }

  return date;
}


// Convert duplicate database errors into a clear API response.
function handleDuplicateError(error) {
  if (error.code === 11000) {
    throw new ApiError(
      409,
      "This batch number already exists for the selected stock item"
    );
  }

  throw error;
}


// CREATE STOCK BATCH
async function createNewStockBatch(data) {
  validateObjectId(data.stockItemId, "StockItem ID");

  // Check whether StockItem exists.
  const stockItem = await findStockItemById(data.stockItemId);

  if (!stockItem) {
    throw new ApiError(404, "Stock item not found");
  }

  // Inactive StockItems cannot receive new batches.
  if (!stockItem.isActive) {
    throw new ApiError(
      400,
      "Cannot create a batch for an inactive stock item"
    );
  }

  const manufactureDate = parseDate(
    data.manufactureDate,
    "manufacture date"
  );

  const expiryDate = parseDate(
    data.expiryDate,
    "expiry date"
  );

  if (expiryDate <= manufactureDate) {
    throw new ApiError(
      400,
      "Expiry date must be after manufacture date"
    );
  }

  // Calculate total quantity in the StockItem base unit.
  const quantityPurchased =
    data.receivedPackCount * data.unitsPerPack;

  if (
    !Number.isSafeInteger(quantityPurchased) ||
    quantityPurchased <= 0
  ) {
    throw new ApiError(
      400,
      "Calculated purchased quantity is invalid"
    );
  }

  const batchNumber = normalizeBatchNumber(data.batchNumber);

  const identity = {
    stockItemId: data.stockItemId,
    batchNumber,
  };

  // Friendly duplicate check.
  const existingBatch = await findStockBatchByIdentity(identity);

  if (existingBatch) {
    throw new ApiError(
      409,
      "This batch number already exists for the selected stock item"
    );
  }

  const stockBatchData = {
    stockItemId: data.stockItemId,
    batchNumber,
    manufacturer: data.manufacturer.trim(),
    manufactureDate,
    expiryDate,
    purchasePrice: data.purchasePrice,
    sellingPrice: data.sellingPrice,
    receivedPackCount: data.receivedPackCount,
    packUnit: data.packUnit,
    unitsPerPack: data.unitsPerPack,

    // Calculated by backend.
    quantityPurchased,

    // Initially all received stock is available.
    quantityAvailable: quantityPurchased,
  };

  try {
    return await createStockBatch(stockBatchData);
  } catch (error) {
    handleDuplicateError(error);
  }
}


// GET ALL STOCK BATCHES
async function getAllStockBatches(query) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  const skip = (page - 1) * limit;

  const filter = {};

  if (query.stockItemId) {
    validateObjectId(query.stockItemId, "StockItem ID");
    filter.stockItemId = query.stockItemId;
  }

  if (query.batchNumber) {
    const escapedBatchNumber = query.batchNumber.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.batchNumber = {
      $regex: escapedBatchNumber,
      $options: "i",
    };
  }

  if (query.manufacturer) {
    const escapedManufacturer = query.manufacturer.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.manufacturer = {
      $regex: escapedManufacturer,
      $options: "i",
    };
  }

  if (query.search) {
    const escapedSearch = query.search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      {
        batchNumber: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
      {
        manufacturer: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
    ];
  }

  const sort = {
    expiryDate: 1,
    createdAt: -1,
  };

  const [stockBatches, totalItems] = await Promise.all([
    findAllStockBatches({
      filter,
      skip,
      limit,
      sort,
    }),
    countStockBatches(filter),
  ]);

  return {
    stockBatches,
    pagination: {
      totalItems,
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      pageSize: limit,
    },
  };
}


// GET STOCK BATCH BY ID
async function getStockBatchById(stockBatchId) {
  validateObjectId(stockBatchId, "StockBatch ID");

  const stockBatch = await findStockBatchById(stockBatchId);

  if (!stockBatch) {
    throw new ApiError(404, "Stock batch not found");
  }

  return stockBatch;
}


// UPDATE STOCK BATCH
async function updateStockBatchById(stockBatchId, data) {
  validateObjectId(stockBatchId, "StockBatch ID");

  const existingBatch = await findStockBatchById(stockBatchId);

  if (!existingBatch) {
    throw new ApiError(404, "Stock batch not found");
  }

  const updateData = {};

  if (data.manufacturer !== undefined) {
    updateData.manufacturer = data.manufacturer.trim();
  }

  if (data.manufactureDate !== undefined) {
    updateData.manufactureDate = parseDate(
      data.manufactureDate,
      "manufacture date"
    );
  }

  if (data.expiryDate !== undefined) {
    updateData.expiryDate = parseDate(
      data.expiryDate,
      "expiry date"
    );
  }

  if (data.purchasePrice !== undefined) {
    updateData.purchasePrice = data.purchasePrice;
  }

  if (data.sellingPrice !== undefined) {
    updateData.sellingPrice = data.sellingPrice;
  }

  if (Object.keys(updateData).length === 0) {
    throw new ApiError(400, "No update fields provided");
  }

  const finalManufactureDate =
    updateData.manufactureDate ?? existingBatch.manufactureDate;

  const finalExpiryDate =
    updateData.expiryDate ?? existingBatch.expiryDate;

  if (finalExpiryDate <= finalManufactureDate) {
    throw new ApiError(
      400,
      "Expiry date must be after manufacture date"
    );
  }

  const hasChanges = Object.keys(updateData).some((key) => {
    const newValue = updateData[key];
    const oldValue = existingBatch[key];

    if (newValue instanceof Date) {
      return newValue.getTime() !== new Date(oldValue).getTime();
    }

    return newValue !== oldValue;
  });

  if (!hasChanges) {
    throw new ApiError(400, "No changes detected");
  }

  return updateStockBatch(stockBatchId, updateData);
}


export {
  createNewStockBatch,
  getAllStockBatches,
  getStockBatchById,
  updateStockBatchById,
};