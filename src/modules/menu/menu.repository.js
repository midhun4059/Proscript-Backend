
import { Module } from "./schemas/module.schema.js";
import { Component } from "./schemas/component.schema.js";
import { RolePermission } from "../permissions/schemas/rolePermission.schema.js";
import { Role } from "../roles/role.schema.js";

// ------------------------------
// MENU OPERATIONS
// ------------------------------

// Create menu
function createMenu(menuData, session) {
  return Module.create([menuData], { session }).then(
    (documents) => documents[0]
  );
}

// Get all menus (optional filters/pagination)
function findAllMenus({ isActive, menuType, search, skip = 0, limit } = {}, session) {
  const filter = {};

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  if (menuType === "primary" || menuType === "secondary") {
    filter.menuType = menuType;
  }

  if (search?.trim()) {
    const regex = { $regex: search.trim(), $options: "i" };
    filter.$or = [
      { moduleName: regex },
      { moduleKey: regex },
      { moduleUrl: regex },
    ];
  }

  let query = Module.find(filter)
    .session(session || null)
    .sort({ parentModuleId: 1, moduleOrder: 1 });

  if (typeof skip === "number" && skip > 0) {
    query = query.skip(skip);
  }

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  return query.lean();
}

function countMenus(filter = {}) {
  return Module.countDocuments(filter);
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

// first check if the component is associated with any role permissions, if yes then return the roles that are associated with the component, else return empty array

async function findComponentPermissionImpact(componentId, session) {
  const permissions = await RolePermission.find({
    componentId,
  })
    .populate("roleId", "roleName")
    .session(session || null)
    .lean();

  return permissions;
}

 
    // this function will delete all the role permissions associated with the component, and then delete the component itself
function deleteComponentPermissions(componentId, session) {
  return RolePermission.deleteMany(
    { componentId },
    { session }
  );
}
// this function will delete the component by its ID and module ID, and return the deleted component

function deleteComponentById(componentId, moduleId, session) {
  return Component.findOneAndDelete({
    _id: componentId,
    moduleId,
  }).session(session || null);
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

async function upsertComponents(moduleId, components, session) {
  const operations = components.map((component) => {
    // Existing component: update using its _id
    if (component._id) {
      return {
        updateOne: {
          filter: {
            _id: component._id,
            moduleId,
          },
          update: {
            $set: {
              componentName: component.componentName,
              componentKey: component.componentKey,
              componentOrder: component.componentOrder,
            },
          },
          upsert: false,
        },
      };
    }

    // New component: insert a new document
    return {
      insertOne: {
        document: {
          moduleId,
          componentName: component.componentName,
          componentKey: component.componentKey,
          componentOrder: component.componentOrder,
        },
      },
    };
  });

  if (!operations.length) {
    return { modifiedCount: 0, insertedCount: 0 };
  }

  return Component.bulkWrite(operations, {
    session,
    ordered: true,
  });
}


function findComponentsByIds(moduleId, componentIds, session) {
  return Component.find({
    _id: { $in: componentIds },
    moduleId,
  })
    .session(session || null)
    .lean();
}

// Check whether a menu order is already used under the same parent.
function findMenuByOrder(parentModuleId, moduleOrder, excludeMenuId, session) {
  const filter = {
    parentModuleId: parentModuleId ?? null,
    moduleOrder,
  };

  if (excludeMenuId) {
    filter._id = { $ne: excludeMenuId };
  }

  return Module.findOne(filter)
    .session(session || null)
    .lean();
}

// Find existing components using any of the submitted orders.
// Exclude components that are themselves being updated.
function findComponentsByOrders(
  moduleId,
  componentOrders,
  excludeComponentIds = [],
  session
) {
  const filter = {
    moduleId,
    componentOrder: { $in: componentOrders },
  };

  if (excludeComponentIds.length > 0) {
    filter._id = { $nin: excludeComponentIds };
  }

  return Component.find(filter)
    .session(session || null)
    .lean();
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
  findComponentsByIds,
  findComponentPermissionImpact,
  deleteComponentPermissions,
  deleteComponentById,
  findComponentsByOrders,
  findMenuByOrder,
  countMenus,
};
