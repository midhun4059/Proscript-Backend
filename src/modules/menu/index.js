
/**
 * Menu Management Module
 */

// Schemas
export { Module } from "./schemas/module.schema.js";
export { Component } from "./schemas/component.schema.js";

// Services
export {
  createMenuWithComponents,
  getAllMenus,
  getMenuById,
  updateMenuWithComponents,
  updateMenuStatus,
} from "./menu.service.js";

// Routes
export { menuRouter } from "./menu.routes.js";
