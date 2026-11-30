import {
  createNewStockItem,
  getAllStockItems,
  getStockItemById,
  updateStockItemById,
  changeStockItemStatus,
} from "./stock-item.service.js";

import { sendSuccess } from "../../../utils/apiResponse.js";

// CREATE STOCK ITEM
async function createStockItemController(request, response) {
  const stockItem = await createNewStockItem(request.body);

  return sendSuccess(
    response,
    "Stock item created successfully",
    stockItem,
    201
  );
}

// GET ALL STOCK ITEMS
async function getAllStockItemsController(request, response) {
  const result = await getAllStockItems(request.query);

  return sendSuccess(
    response,
    "Stock items fetched successfully",
    result,
    200
  );
}

// GET STOCK ITEM BY ID
async function getStockItemByIdController(request, response) {
  const stockItem = await getStockItemById(request.params.id);

  return sendSuccess(
    response,
    "Stock item fetched successfully",
    stockItem,
    200
  );
}

// UPDATE STOCK ITEM
async function updateStockItemController(request, response) {
  const stockItem = await updateStockItemById(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    "Stock item updated successfully",
    stockItem,
    200
  );
}

// CHANGE STOCK ITEM STATUS
async function changeStockItemStatusController(request, response) {
  const stockItem = await changeStockItemStatus(
    request.params.id,
    request.body.isActive
  );

  return sendSuccess(
    response,
    `Stock item ${request.body.isActive ? "activated" : "deactivated"} successfully`,
    stockItem,
    200
  );
}

export {
  createStockItemController,
  getAllStockItemsController,
  getStockItemByIdController,
  updateStockItemController,
  changeStockItemStatusController,
};