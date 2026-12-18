import express from "express";

import { authenticate } from "../../../middleware/authenticate.js";
import { authorizeRoles } from "../../../middleware/authorize.js";
import { validateRequest } from "../../../middleware/validate.js";
import { rejectUnknownFields } from "../../../middleware/rejectUnknownFields.js";

import { asyncHandler } from "../../../utils/asyncHandler.js";

import {
  createStockItemController,
  getAllStockItemsController,
  getStockItemByIdController,
  updateStockItemController,
  changeStockItemStatusController,
} from "./stock-item.controller.js";

import { getStockOverviewController } from "../overview/overview.controller.js";

import {
  createStockItemValidation,
  updateStockItemValidation,
  stockItemIdValidation,
  stockItemStatusValidation,
  getAllStockItemsValidation,
} from "./stock-item.validation.js";

const router = express.Router();

router.use(authenticate);

// GET ALL STOCK ITEMS
router.get(
  "/",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  getAllStockItemsValidation,
  validateRequest,
  asyncHandler(getAllStockItemsController)
);

// GET STOCK OVERVIEW COUNTS
router.get(
  "/overview",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  asyncHandler(getStockOverviewController)
);

// GET STOCK ITEM BY ID
router.get(
  "/:id",
  authorizeRoles("Super Admin", "Doctor", "Front Office"),
  stockItemIdValidation,
  validateRequest,
  asyncHandler(getStockItemByIdController)
);

// CREATE STOCK ITEM
router.post(
  "/",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "itemName",
    "itemCategory",
    "itemForm",
    "baseUnit",
    "reorderLevel",
  ]),
  createStockItemValidation,
  validateRequest,
  asyncHandler(createStockItemController)
);

// UPDATE STOCK ITEM
router.patch(
  "/:id",
  authorizeRoles("Super Admin"),
  rejectUnknownFields([
    "itemName",
    "itemCategory",
    "itemForm",
    "baseUnit",
    "reorderLevel",
  ]),
  updateStockItemValidation,
  validateRequest,
  asyncHandler(updateStockItemController)
);

// ACTIVATE / DEACTIVATE STOCK ITEM
router.patch(
  "/:id/status",
  authorizeRoles("Super Admin"),
  rejectUnknownFields(["isActive"]),
  stockItemStatusValidation,
  validateRequest,
  asyncHandler(changeStockItemStatusController)
);

export { router as stockItemRoutes };