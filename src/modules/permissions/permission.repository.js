import mongoose from "mongoose";

import { Role } from "../roles/role.schema.js";
import { RolePermission } from "./schemas/rolePermission.schema.js";

// Register the existing Menu and Component models.
// Your actual Menu model name is "Module".
import "../menu/schemas/module.schema.js";
import "../menu/schemas/component.schema.js";

const Module = mongoose.model("Module");
const Component = mongoose.model("Component");

// --------------------------------------------------
// ROLE QUERIES
// --------------------------------------------------

async function findAllRoles({ search, isActive, skip = 0, limit } = {}) {
  const filter = {};

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  if (search?.trim()) {
    const regex = { $regex: search.trim(), $options: "i" };
    filter.$or = [{ roleName: regex }, { description: regex }];
  }

  let query = Role.find(filter)
    .select("_id roleName description isSystem isActive defaultPageModuleId")
    .populate("defaultPageModuleId", "moduleName moduleUrl")
    .sort({ createdAt: 1 });

  if (typeof skip === "number" && skip > 0) {
    query = query.skip(skip);
  }

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  return query.lean();
}

function countRoles(filter = {}) {
  return Role.countDocuments(filter);
}

async function findRoleById(roleId) {
  return Role.findById(roleId);
}

// --------------------------------------------------
// MODULE AND COMPONENT QUERIES
// --------------------------------------------------

async function findActiveModulesWithComponents(session = null) {
  let moduleQuery = Module.find({ isActive: true })
    .sort({ moduleOrder: 1 });

  if (session) {
    moduleQuery = moduleQuery.session(session);
  }

  const modules = await moduleQuery.lean();

  const moduleIds = modules.map((module) => module._id);

  let componentQuery = Component.find({
    moduleId: { $in: moduleIds },
  }).sort({ componentOrder: 1 });

  if (session) {
    componentQuery = componentQuery.session(session);
  }

  const components = await componentQuery.lean();

  const componentsByModule = new Map();

  for (const component of components) {
    const moduleId = component.moduleId.toString();

    if (!componentsByModule.has(moduleId)) {
      componentsByModule.set(moduleId, []);
    }

    componentsByModule.get(moduleId).push(component);
  }

  return modules.map((module) => ({
    ...module,
    components: componentsByModule.get(module._id.toString()) || [],
  }));
}

async function findActiveModulesByIds(moduleIds, session) {
  return Module.find({
    _id: { $in: moduleIds },
    isActive: true,
  })
    .session(session)
    .lean();
}

async function findComponentsByIds(componentIds, session) {
  return Component.find({
    _id: { $in: componentIds },
  })
    .session(session)
    .lean();
}

// --------------------------------------------------
// PERMISSION QUERIES
// --------------------------------------------------

async function findPermissionsByRoleId(roleId) {
  return RolePermission.find({ roleId }).lean();
}

async function countPermissionsByRoleId(roleId, session = null) {
  let query = RolePermission.countDocuments({ roleId });

  if (session) {
    query = query.session(session);
  }

  return query;
}

// Get permission counts for all roles in one query.
// This avoids running one count query for every role.
async function findPermissionCountsByRoleIds() {
  return RolePermission.aggregate([
    {
      $group: {
        _id: "$roleId",
        count: { $sum: 1 },
      },
    },
  ]);
}

// Initial configuration: insert all permissions at once.
async function createPermissions(permissions, roleId, session) {
  const permissionDocuments = permissions.map((permission) => ({
    roleId,
    moduleId: permission.moduleId,
    componentId: permission.componentId,
    isEnabled: permission.isEnabled,
  }));

  return RolePermission.insertMany(permissionDocuments, {
    session,
    ordered: true,
  });
}

// Later edits: update only the submitted components.
// Upsert also supports components added after initial configuration.
async function bulkUpsertPermissions(permissions, roleId, session) {
  const operations = permissions.map((permission) => ({
    updateOne: {
      filter: {
        roleId,
        componentId: permission.componentId,
      },
      update: {
        $set: {
          moduleId: permission.moduleId,
          isEnabled: permission.isEnabled,
        },
        $setOnInsert: {
          roleId,
          componentId: permission.componentId,
        },
      },
      upsert: true,
    },
  }));

  return RolePermission.bulkWrite(operations, { session });
}

export {
  findAllRoles,
  countRoles,
  findRoleById,

  findActiveModulesWithComponents,
  findActiveModulesByIds,
  findComponentsByIds,

  findPermissionsByRoleId,
  countPermissionsByRoleId,
  findPermissionCountsByRoleIds,

  createPermissions,
  bulkUpsertPermissions,
};