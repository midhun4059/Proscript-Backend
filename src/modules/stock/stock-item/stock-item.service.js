import mongoose from "mongoose";

import { ApiError } from "../../../utils/apiError.js";

import {
  generateStockItemCode,
  findStockItemByIdentity,
  createStockItem,
  findAllStockItems,
  countStockItems,
  findStockItemById,
  updateStockItem,
  updateStockItemStatus,
} from "./stock-item.repository.js";
import { getStockBatchQuantityTotals } from "../stock-batches/stock-batch.repository.js";


// Normalize item name for duplicate checking.
function normalizeItemName(itemName) {
  return itemName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}


// Format item name for display.
function formatItemName(itemName) {
  return itemName.trim().replace(/\s+/g, " ");
}


// Validate MongoDB ObjectId.
function validateObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "Invalid StockItem ID");
  }
}


// Convert MongoDB duplicate key error into API error.
function handleDuplicateError(error) {
  if (error.code === 11000) {
    throw new ApiError(
      409,
      "A stock item with these details already exists"
    );
  }

  throw error;
}


// Attach derived batch totals to stock item responses.
// Totals are never stored on StockItem; StockBatch remains the source of truth.
async function attachStockItemQuantities(stockItems) {
  const itemList = stockItems.map((stockItem) =>
    typeof stockItem.toObject === "function"
      ? stockItem.toObject()
      : stockItem
  );

  if (itemList.length === 0) {
    return [];
  }

  const totals = await getStockBatchQuantityTotals(
    itemList.map((item) => item._id)
  );

  const totalsByItemId = new Map(
    totals.map((total) => [String(total._id), total])
  );

  return itemList.map((item) => {
    const itemTotals = totalsByItemId.get(String(item._id));

    return {
      ...item,
      totalQuantityPurchased: itemTotals?.totalQuantityPurchased ?? 0,
      totalQuantityAvailable: itemTotals?.totalQuantityAvailable ?? 0,
    };
  });
}


// CREATE STOCK ITEM
async function createNewStockItem(data) {
  const itemName = formatItemName(data.itemName);

  const itemNameNormalized = normalizeItemName(itemName);

  const itemForm = data.itemForm || null;

  const identity = {
    itemNameNormalized,
    itemCategory: data.itemCategory,
    itemForm,
    baseUnit: data.baseUnit,
  };

  // Friendly duplicate check before attempting database insertion.
  const existingItem = await findStockItemByIdentity(identity);

  if (existingItem) {
    throw new ApiError(
      409,
      "This stock item already exists"
    );
  }

  const itemCode = await generateStockItemCode();

  const stockItemData = {
    itemCode,
    itemName,
    itemNameNormalized,
    itemCategory: data.itemCategory,
    itemForm,
    baseUnit: data.baseUnit,
    reorderLevel: data.reorderLevel ?? 0,
    isActive: true,
  };

  try {
    const stockItem = await createStockItem(stockItemData);
    const [createdItem] = await attachStockItemQuantities([stockItem]);

    return createdItem;
  } catch (error) {
    handleDuplicateError(error);
  }
}


// GET ALL STOCK ITEMS
async function getAllStockItems(query) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;

  const skip = (page - 1) * limit;

  const filter = {};

  if (query.itemCategory) {
    filter.itemCategory = query.itemCategory;
  }

  if (query.itemForm) {
    filter.itemForm = query.itemForm;
  }

  if (query.baseUnit) {
    filter.baseUnit = query.baseUnit;
  }

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }

  if (query.search) {
    const escapedSearch = query.search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      { itemName: { $regex: escapedSearch, $options: "i" } },
      { itemCode: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  const sort = { createdAt: -1 };

  const [stockItems, totalItems] = await Promise.all([
    findAllStockItems({
      filter,
      skip,
      limit,
      sort,
    }),
    countStockItems(filter),
  ]);

  return {
    stockItems: await attachStockItemQuantities(stockItems),
    pagination: {
      totalItems,
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      pageSize: limit,
    },
  };
}


// GET STOCK ITEM BY ID
async function getStockItemById(stockItemId) {
  validateObjectId(stockItemId);

  const stockItem = await findStockItemById(stockItemId);

  if (!stockItem) {
    throw new ApiError(404, "Stock item not found");
  }

  const [itemWithQuantities] = await attachStockItemQuantities([stockItem]);

  return itemWithQuantities;
}


// UPDATE STOCK ITEM
async function updateStockItemById(stockItemId, data) {
  validateObjectId(stockItemId);

  const existingItem = await findStockItemById(stockItemId);

  if (!existingItem) {
    throw new ApiError(404, "Stock item not found");
  }

  const updateData = {};

  if (data.itemName !== undefined) {
    updateData.itemName = formatItemName(data.itemName);
    updateData.itemNameNormalized = normalizeItemName(
      updateData.itemName
    );
  }

  if (data.itemCategory !== undefined) {
    updateData.itemCategory = data.itemCategory;
  }

  if (data.itemForm !== undefined) {
    updateData.itemForm = data.itemForm || null;
  }

  if (data.baseUnit !== undefined) {
    updateData.baseUnit = data.baseUnit;
  }

  if (data.reorderLevel !== undefined) {
    updateData.reorderLevel = data.reorderLevel;
  }

  // No fields supplied.
  if (Object.keys(updateData).length === 0) {
    throw new ApiError(400, "No update fields provided");
  }

  // Prevent unnecessary database updates.
  const hasChanges = Object.keys(updateData).some(
    (key) => updateData[key] !== existingItem[key]
  );

  if (!hasChanges) {
    throw new ApiError(400, "No changes detected");
  }

  // Check for duplicates using the final values.
  const finalIdentity = {
    itemNameNormalized:
      updateData.itemNameNormalized ??
      normalizeItemName(existingItem.itemName),

    itemCategory:
      updateData.itemCategory ?? existingItem.itemCategory,

    itemForm:
      updateData.itemForm !== undefined
        ? updateData.itemForm
        : existingItem.itemForm,

    baseUnit:
      updateData.baseUnit ?? existingItem.baseUnit,
  };

  const duplicateItem = await findStockItemByIdentity(
    finalIdentity
  );

  if (
    duplicateItem &&
    duplicateItem._id.toString() !== stockItemId
  ) {
    throw new ApiError(
      409,
      "Another stock item with these details already exists"
    );
  }

  try {
    const updatedItem = await updateStockItem(stockItemId, updateData);
    const [itemWithQuantities] = await attachStockItemQuantities([updatedItem]);

    return itemWithQuantities;
  } catch (error) {
    handleDuplicateError(error);
  }
}


// ACTIVATE / DEACTIVATE STOCK ITEM
async function changeStockItemStatus(stockItemId, isActive) {
  validateObjectId(stockItemId);

  const existingItem = await findStockItemById(stockItemId);

  if (!existingItem) {
    throw new ApiError(404, "Stock item not found");
  }

  if (existingItem.isActive === isActive) {
    throw new ApiError(
      400,
      `Stock item is already ${isActive ? "active" : "inactive"}`
    );
  }

  /*
    Future validation:
    Before deactivating a StockItem, we should check:
    1. Whether it has available stock in StockBatch.
    2. Whether an active Medicine is linked to it.

    We will add these checks after implementing StockBatch
    and Medicine modules.
  */

  const updatedItem = await updateStockItemStatus(stockItemId, isActive);
  const [itemWithQuantities] = await attachStockItemQuantities([updatedItem]);

  return itemWithQuantities;
}


export {
  createNewStockItem,
  getAllStockItems,
  getStockItemById,
  updateStockItemById,
  changeStockItemStatus,
};