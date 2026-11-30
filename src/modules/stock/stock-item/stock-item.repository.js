import {
  StockItem
} from "./stock-item.schema.js";
import { getNextSequence } from "../../../utils/counter.utils.js";



// Generate codes like SI-000001, SI-000002, etc.
async function generateStockItemCode() {
  const sequence = await getNextSequence("stockItemCode");

  return `SI-${String(sequence).padStart(6, "0")}`;
}

// Find duplicate stock item.
async function findStockItemByIdentity(identity) {
  return StockItem.findOne(identity).lean();
}

// Create stock item.
async function createStockItem(data) {
  return StockItem.create(data);
}

// Get all stock items.
async function findAllStockItems({
  filter,
  skip,
  limit,
  sort,
}) {
  return StockItem.find(filter)
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
}

// Count stock items for pagination.
async function countStockItems(filter) {
  return StockItem.countDocuments(filter);
}

// Get one stock item.
async function findStockItemById(stockItemId) {
  return StockItem.findById(stockItemId).lean();
}

// Update stock item.
async function updateStockItem(stockItemId, updateData) {
  return StockItem.findByIdAndUpdate(
    stockItemId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    }
  ).lean();
}

// Update active status.
async function updateStockItemStatus(stockItemId, isActive) {
  return StockItem.findByIdAndUpdate(
    stockItemId,
    { $set: { isActive } },
    {
      new: true,
      runValidators: true,
    }
  ).lean();
}

export {
  generateStockItemCode,
  findStockItemByIdentity,
  createStockItem,
  findAllStockItems,
  countStockItems,
  findStockItemById,
  updateStockItem,
  updateStockItemStatus,
};