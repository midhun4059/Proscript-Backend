
import mongoose from "mongoose";

import { Role } from "../roles/role.schema.js";
import { RolePermission } from "./schemas/rolePermission.schema.js";

// Register the existing Menu and Component models.
// Your Menu model is registered as "Module".
import  "../menu/schemas/module.schema.js";
import "../menu/schemas/component.schema.js";

const Module = mongoose.model("Module");
const Component = mongoose.model("Component");

// --------------------------------------------------
// ROLE QUERIES
// --------------------------------------------------

async function findAllRoles() {
  return Role.find({})
    .select("_id roleName description isSystem isActive")
    .sort({ createdAt: 1 })
    .lean();
}

async function findRoleById(roleId) {
  return Role.findById(roleId).lean();
}

// --------------------------------------------------
// MODULE AND COMPONENT QUERIES
// --------------------------------------------------

async function findActiveModulesWithComponents() {
  const modules = await Module.find({ isActive: true })
    .sort({ moduleOrder: 1 })
    .lean();

  const components = await Component.find({
    moduleId: { $in: modules.map((module) => module._id) },
  })
    .sort({ componentOrder: 1 })
    .lean();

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

async function disableAllRolePermissions(roleId, session) {
  return RolePermission.updateMany(
    { roleId },
    { $set: { isEnabled: false } },
    { session }
  );
}

async function bulkUpsertPermissions(permissions, roleId, session) {
  if (!permissions.length) return;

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
  findRoleById,
  findActiveModulesWithComponents,
  findActiveModulesByIds,
  findComponentsByIds,
  findPermissionsByRoleId,
  disableAllRolePermissions,
  bulkUpsertPermissions,
};
