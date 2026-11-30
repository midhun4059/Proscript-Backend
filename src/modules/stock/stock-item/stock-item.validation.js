import { body, param, query } from "express-validator";

const itemCategories = [
  "MEDICINE",
  "CONSUMABLE",
  "PRODUCT",
];

const itemForms = [
  "TABLET",
  "CAPSULE",
  "SYRUP",
  "SUSPENSION",
  "INJECTION",
  "DROPS",
  "CREAM",
  "OINTMENT",
  "POWDER",
  "OTHER",
];

const baseUnits = [
  "TABLET",
  "CAPSULE",
  "ML",
  "GRAM",
  "KG",
  "PIECE",
  "VIAL",
  "AMPOULE",
  "BOTTLE",
  "TUBE",
  "ROLL",
  "UNIT",
];

// CREATE STOCK ITEM
const createStockItemValidation = [
  body("itemName")
    .trim()
    .notEmpty()
    .withMessage("Item name is required")
    .isLength({ min: 2, max: 120 })
    .withMessage("Item name must be between 2 and 120 characters"),

  body("itemCategory")
    .trim()
    .notEmpty()
    .withMessage("Item category is required")
    .toUpperCase()
    .isIn(itemCategories)
    .withMessage("Invalid item category"),

  body("itemForm")
    .optional({ nullable: true })
    .trim()
    .toUpperCase()
    .isIn(itemForms)
    .withMessage("Invalid item form"),

  body("baseUnit")
    .trim()
    .notEmpty()
    .withMessage("Base unit is required")
    .toUpperCase()
    .isIn(baseUnits)
    .withMessage("Invalid base unit"),

  body("reorderLevel")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Reorder level must be zero or greater")
    .toFloat(),
];

// UPDATE STOCK ITEM
const updateStockItemValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid StockItem ID"),

  body("itemName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Item name cannot be empty")
    .isLength({ min: 2, max: 120 })
    .withMessage("Item name must be between 2 and 120 characters"),

  body("itemCategory")
    .optional()
    .trim()
    .toUpperCase()
    .isIn(itemCategories)
    .withMessage("Invalid item category"),

  body("itemForm")
    .optional({ nullable: true })
    .trim()
    .toUpperCase()
    .isIn(itemForms)
    .withMessage("Invalid item form"),

  body("baseUnit")
    .optional()
    .trim()
    .toUpperCase()
    .isIn(baseUnits)
    .withMessage("Invalid base unit"),

  body("reorderLevel")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Reorder level must be zero or greater")
    .toFloat(),
];

// GET STOCK ITEM BY ID
const stockItemIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid StockItem ID"),
];

// CHANGE STOCK ITEM STATUS
const stockItemStatusValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid StockItem ID"),

  body("isActive")
    .exists()
    .withMessage("isActive is required")
    .isBoolean()
    .withMessage("isActive must be true or false")
    .toBoolean(),
];

// GET ALL STOCK ITEMS
const getAllStockItemsValidation = [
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

  query("search")
    .optional()
    .trim()
    .isLength({ max: 120 })
    .withMessage("Search cannot exceed 120 characters"),

  query("itemCategory")
    .optional()
    .trim()
    .toUpperCase()
    .isIn(itemCategories)
    .withMessage("Invalid item category"),

  query("itemForm")
    .optional()
    .trim()
    .toUpperCase()
    .isIn(itemForms)
    .withMessage("Invalid item form"),

  query("baseUnit")
    .optional()
    .trim()
    .toUpperCase()
    .isIn(baseUnits)
    .withMessage("Invalid base unit"),

  query("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be true or false")
    .toBoolean(),
];

export {
  createStockItemValidation,
  updateStockItemValidation,
  stockItemIdValidation,
  stockItemStatusValidation,
  getAllStockItemsValidation,
};