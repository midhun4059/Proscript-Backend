import { body, param, query } from "express-validator";

const packUnits = [
  "STRIP",
  "BOX",
  "BOTTLE",
  "VIAL",
  "AMPOULE",
  "TUBE",
  "ROLL",
  "PACK",
  "PIECE",
  "UNIT",
  "OTHER",
];


// CREATE STOCK BATCH
const createStockBatchValidation = [
  body("stockItemId")
    .notEmpty()
    .withMessage("StockItem ID is required")
    .isMongoId()
    .withMessage("Invalid StockItem ID"),

  body("batchNumber")
    .trim()
    .notEmpty()
    .withMessage("Batch number is required")
    .isLength({ max: 100 })
    .withMessage("Batch number cannot exceed 100 characters"),

  body("manufacturer")
    .trim()
    .notEmpty()
    .withMessage("Manufacturer is required")
    .isLength({ max: 150 })
    .withMessage("Manufacturer cannot exceed 150 characters"),

  body("manufactureDate")
    .notEmpty()
    .withMessage("Manufacture date is required")
    .isISO8601({ strict: true })
    .withMessage("Invalid manufacture date"),

  body("expiryDate")
    .notEmpty()
    .withMessage("Expiry date is required")
    .isISO8601({ strict: true })
    .withMessage("Invalid expiry date"),

  body("purchasePrice")
    .notEmpty()
    .withMessage("Purchase price is required")
    .isFloat({ min: 0 })
    .withMessage("Purchase price must be zero or greater")
    .toFloat(),

  body("sellingPrice")
    .notEmpty()
    .withMessage("Selling price is required")
    .isFloat({ min: 0 })
    .withMessage("Selling price must be zero or greater")
    .toFloat(),

  body("receivedPackCount")
    .notEmpty()
    .withMessage("Received pack count is required")
    .isInt({ min: 1 })
    .withMessage("Received pack count must be a positive integer")
    .toInt(),

  body("packUnit")
    .trim()
    .notEmpty()
    .withMessage("Pack unit is required")
    .toUpperCase()
    .isIn(packUnits)
    .withMessage("Invalid pack unit"),

  body("unitsPerPack")
    .notEmpty()
    .withMessage("Units per pack is required")
    .isInt({ min: 1 })
    .withMessage("Units per pack must be a positive integer")
    .toInt(),
];


// UPDATE STOCK BATCH
const updateStockBatchValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid StockBatch ID"),

  body("manufacturer")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Manufacturer cannot be empty")
    .isLength({ max: 150 })
    .withMessage("Manufacturer cannot exceed 150 characters"),

  body("manufactureDate")
    .optional()
    .isISO8601({ strict: true })
    .withMessage("Invalid manufacture date"),

  body("expiryDate")
    .optional()
    .isISO8601({ strict: true })
    .withMessage("Invalid expiry date"),

  body("purchasePrice")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Purchase price must be zero or greater")
    .toFloat(),

  body("sellingPrice")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Selling price must be zero or greater")
    .toFloat(),
];


// GET STOCK BATCH BY ID
const stockBatchIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid StockBatch ID"),
];


// GET ALL STOCK BATCHES
const getAllStockBatchesValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer")
    .toInt(),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100")
    .toInt(),

  query("stockItemId")
    .optional()
    .isMongoId()
    .withMessage("Invalid StockItem ID"),

  query("batchNumber")
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage("Batch number search is too long"),

  query("manufacturer")
    .optional()
    .trim()
    .isLength({ max: 150 })
    .withMessage("Manufacturer search is too long"),

  query("search")
    .optional()
    .trim()
    .isLength({ max: 150 })
    .withMessage("Search cannot exceed 150 characters"),
];


export {
  createStockBatchValidation,
  updateStockBatchValidation,
  stockBatchIdValidation,
  getAllStockBatchesValidation,
};