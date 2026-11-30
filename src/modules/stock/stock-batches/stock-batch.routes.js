import express from "express";

import { authenticate } from "../../../middleware/authenticate.js";
import { authorizeRoles } from "../../../middleware/authorize.js";
import { validateRequest } from "../../../middleware/validate.js";
import { rejectUnknownFields } from "../../../middleware/rejectUnknownFields.js";

import { asyncHandler } from "../../../utils/asyncHandler.js";

import {
  createStockBatchController,
  getAllStockBatchesController,
  getStockBatchByIdController,
  updateStockBatchController,
} from "./stock-batch.controller.js";

import {
  createStockBatchValidation,
  updateStockBatchValidation,
  stockBatchIdValidation,
  getAllStockBatchesValidation,
} from "./stock-batch.validation.js";


const router = express.Router();

router.use(authenticate);


// GET ALL STOCK BATCHES
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllStockBatchesValidation,
  validateRequest,
  asyncHandler(getAllStockBatchesController)
);


// GET STOCK BATCH BY ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  stockBatchIdValidation,
  validateRequest,
  asyncHandler(getStockBatchByIdController)
);


// CREATE STOCK BATCH
router.post(
  "/",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "stockItemId",
    "batchNumber",
    "manufacturer",
    "manufactureDate",
    "expiryDate",
    "purchasePrice",
    "sellingPrice",
    "receivedPackCount",
    "packUnit",
    "unitsPerPack",
  ]),
  createStockBatchValidation,
  validateRequest,
  asyncHandler(createStockBatchController)
);


// UPDATE STOCK BATCH DETAILS
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "manufacturer",
    "manufactureDate",
    "expiryDate",
    "purchasePrice",
    "sellingPrice",
  ]),
  updateStockBatchValidation,
  validateRequest,
  asyncHandler(updateStockBatchController)
);


export { router as stockBatchRoutes };