import mongoose from "mongoose";

import { StockBatch } from "./stock-batch.schema.js";
import { StockItem } from "../stock-item/stock-item.schema.js";


// Find the linked StockItem.
async function findStockItemById(stockItemId) {
  return StockItem.findById(stockItemId).lean();
}


// Check whether the batch already exists for this StockItem.
async function findStockBatchByIdentity(identity) {
  return StockBatch.findOne(identity).lean();
}


// Create StockBatch.
async function createStockBatch(data) {
  return StockBatch.create(data);
}


// Get all StockBatches.
async function findAllStockBatches({
  filter,
  skip,
  limit,
  sort,
}) {
  return StockBatch.find(filter)
    .populate(
      "stockItemId",
      "itemCode itemName itemCategory itemForm baseUnit"
    )
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
}


// Count StockBatches.
async function countStockBatches(filter) {
  return StockBatch.countDocuments(filter);
}


// Sum stored batch quantities per stock item.
// Stock items do not persist totals; available stock is derived from batches.
async function getStockBatchQuantityTotals(stockItemIds) {
  if (stockItemIds.length === 0) {
    return [];
  }

  return StockBatch.aggregate([
    {
      $match: {
        stockItemId: {
          $in: stockItemIds.map(
            (stockItemId) => new mongoose.Types.ObjectId(stockItemId)
          ),
        },
      },
    },
    {
      $group: {
        _id: "$stockItemId",
        totalQuantityPurchased: { $sum: "$quantityPurchased" },
        totalQuantityAvailable: { $sum: "$quantityAvailable" },
      },
    },
  ]);
}


// Get StockBatch by ID.
async function findStockBatchById(stockBatchId) {
  return StockBatch.findById(stockBatchId)
    .populate(
      "stockItemId",
      "itemCode itemName itemCategory itemForm baseUnit"
    )
    .lean();
}


// Update permitted batch details.
// Quantity fields and linked StockItem are deliberately excluded.
async function updateStockBatch(stockBatchId, updateData) {
  return StockBatch.findByIdAndUpdate(
    stockBatchId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate(
      "stockItemId",
      "itemCode itemName itemCategory itemForm baseUnit"
    )
    .lean();
}

export {
  findStockItemById,
  findStockBatchByIdentity,
  createStockBatch,
  findAllStockBatches,
  countStockBatches,
  getStockBatchQuantityTotals,
  findStockBatchById,
  updateStockBatch,
};