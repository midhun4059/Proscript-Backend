import { body, param, query } from "express-validator";

const createMedicineValidation = [
  body("medicineName")
    .trim()
    .notEmpty()
    .withMessage("Medicine name is required.")
    .isLength({ max: 150 })
    .withMessage("Medicine name cannot exceed 150 characters."),

  body("medicineType")
    .trim()
    .notEmpty()
    .withMessage("Medicine type is required."),

  body("route")
    .trim()
    .notEmpty()
    .withMessage("Medicine route is required."),

  body("isAvailableInClinic")
    .optional()
    .isBoolean()
    .withMessage("isAvailableInClinic must be true or false.")
    .toBoolean(),

  body("stockItemId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid StockItem ID."),

  body("consumables")
    .optional()
    .isArray()
    .withMessage("Consumables must be an array."),

  body("consumables.*.stockItemId")
    .if(body("consumables").exists())
    .isMongoId()
    .withMessage("Each consumable must have a valid StockItem ID."),

  body("consumables.*.quantityPerAdministration")
    .if(body("consumables").exists())
    .isFloat({ gt: 0 })
    .withMessage("quantityPerAdministration must be greater than zero.")
    .toFloat(),
];

const updateMedicineValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid medicine ID."),

  body("medicineName")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Medicine name cannot be empty.")
    .isLength({ max: 150 })
    .withMessage("Medicine name cannot exceed 150 characters."),

  body("medicineType")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Medicine type cannot be empty."),

  body("route")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Medicine route cannot be empty."),

  body("isAvailableInClinic")
    .optional()
    .isBoolean()
    .withMessage("isAvailableInClinic must be true or false.")
    .toBoolean(),

  body("stockItemId")
    .optional({ nullable: true })
    .isMongoId()
    .withMessage("Invalid StockItem ID."),

  body("consumables")
    .optional()
    .isArray()
    .withMessage("Consumables must be an array."),

  body("consumables.*.stockItemId")
    .if(body("consumables").exists())
    .isMongoId()
    .withMessage("Each consumable must have a valid StockItem ID."),

  body("consumables.*.quantityPerAdministration")
    .if(body("consumables").exists())
    .isFloat({ gt: 0 })
    .withMessage("quantityPerAdministration must be greater than zero.")
    .toFloat(),
];

const medicineIdValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid medicine ID."),
];

const medicineStatusValidation = [
  param("id")
    .isMongoId()
    .withMessage("Invalid medicine ID."),

  body("isActive")
    .exists()
    .withMessage("isActive is required.")
    .isBoolean()
    .withMessage("isActive must be true or false.")
    .toBoolean(),
];

const getAllMedicinesValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer.")
    .toInt(),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100.")
    .toInt(),

  query("search")
    .optional()
    .trim(),

  query("medicineType")
    .optional()
    .trim(),

  query("isActive")
    .optional()
    .isBoolean()
    .withMessage("isActive must be true or false.")
    .toBoolean(),

  query("isAvailableInClinic")
    .optional()
    .isBoolean()
    .withMessage("isAvailableInClinic must be true or false.")
    .toBoolean(),
];

export {
  createMedicineValidation,
  updateMedicineValidation,
  medicineIdValidation,
  medicineStatusValidation,
  getAllMedicinesValidation,
};