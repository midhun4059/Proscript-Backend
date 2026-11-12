
import { Module } from "./schemas/module.schema.js";
import { Component } from "./schemas/component.schema.js";

// ------------------------------
// MENU OPERATIONS
// ------------------------------

// Create menu
function createMenu(menuData, session) {
  return Module.create([menuData], { session }).then(
    (documents) => documents[0]
  );
}

// Get all menus
function findAllMenus(session) {
  return Module.find()
    .session(session || null)
    .sort({ parentModuleId: 1, moduleOrder: 1 })
    .lean();
}

// Get menu by ID
function findMenuById(menuId, session) {
  return Module.findById(menuId)
    .session(session || null)
    .lean();
}

// Find menu by key
function findMenuByKey(moduleKey, session) {
  return Module.findOne({ moduleKey })
    .session(session || null)
    .lean();
}

// Update menu
function updateMenu(menuId, updateData, session) {
  return Module.findByIdAndUpdate(
    menuId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
      session,
    }
  ).lean();
}

// Update menu status
function updateMenuStatus(menuId, isActive, session) {
  return Module.findByIdAndUpdate(
    menuId,
    { $set: { isActive } },
    {
      new: true,
      runValidators: true,
      session,
    }
  ).lean();
}

// Check whether a menu has children
function findChildMenus(parentModuleId, session) {
  return Module.find({ parentModuleId })
    .session(session || null)
    .lean();
}

// ------------------------------
// COMPONENT OPERATIONS
// ------------------------------

// Create multiple components
function createComponents(components, session) {
  return Component.insertMany(components, {
    session,
    ordered: true,
  });
}

// Get components belonging to a menu
function findComponentsByMenuId(moduleId, session) {
  return Component.find({ moduleId })
    .session(session || null)
    .sort({ componentOrder: 1 })
    .lean();
}

// Find a component by its key within a menu
function findComponentByKey(moduleId, componentKey, session) {
  return Component.findOne({
    moduleId,
    componentKey,
  })
    .session(session || null)
    .lean();
}

// Update or insert components
function upsertComponents(moduleId, components, session) {
  const operations = components.map((component) => ({
    updateOne: {
      filter: {
        moduleId,
        componentKey: component.componentKey,
      },
      update: {
        $set: {
          componentName: component.componentName,
          componentOrder: component.componentOrder,
        },
        $setOnInsert: {
          moduleId,
          componentKey: component.componentKey,
        },
      },
      upsert: true,
    },
  }));

  if (!operations.length) {
    return Promise.resolve({ modifiedCount: 0, upsertedCount: 0 });
  }

  return Component.bulkWrite(operations, { session });
}

export {
  createMenu,
  findAllMenus,
  findMenuById,
  findMenuByKey,
  updateMenu,
  updateMenuStatus,
  findChildMenus,
  createComponents,
  findComponentsByMenuId,
  findComponentByKey,
  upsertComponents,
};
