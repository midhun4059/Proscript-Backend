import {
  createNewStockBatch,
  getAllStockBatches,
  getStockBatchById,
  updateStockBatchById,
} from "./stock-batch.service.js";

import { sendSuccess } from "../../../utils/apiResponse.js";


// CREATE STOCK BATCH
async function createStockBatchController(request, response) {
  const stockBatch = await createNewStockBatch(request.body);

  return sendSuccess(
    response,
    "Stock batch created successfully",
    stockBatch,
    201
  );
}


// GET ALL STOCK BATCHES
async function getAllStockBatchesController(request, response) {
  const result = await getAllStockBatches(request.query);

  return sendSuccess(
    response,
    "Stock batches fetched successfully",
    result,
    200
  );
}


// GET STOCK BATCH BY ID
async function getStockBatchByIdController(request, response) {
  const stockBatch = await getStockBatchById(request.params.id);

  return sendSuccess(
    response,
    "Stock batch fetched successfully",
    stockBatch,
    200
  );
}


// UPDATE STOCK BATCH
async function updateStockBatchController(request, response) {
  const stockBatch = await updateStockBatchById(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    "Stock batch updated successfully",
    stockBatch,
    200
  );
}


export {
  createStockBatchController,
  getAllStockBatchesController,
  getStockBatchByIdController,
  updateStockBatchController,
};