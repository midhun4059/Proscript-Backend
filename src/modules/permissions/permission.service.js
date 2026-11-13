
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  findAllRoles,
  findRoleById,
  findActiveModulesWithComponents,
  findActiveModulesByIds,
  findComponentsByIds,
  findPermissionsByRoleId,
  disableAllRolePermissions,
  bulkUpsertPermissions,
} from "./permission.repository.js";

const isSuperAdmin = (role) =>
  role.roleName === "Super Admin";

// --------------------------------------------------
// GET ALL ROLES
// --------------------------------------------------

async function getPermissionRoles() {
  return findAllRoles();
}

// --------------------------------------------------
// GET ROLE PERMISSIONS
// --------------------------------------------------

async function getRolePermissions(roleId) {
  if (!mongoose.isValidObjectId(roleId)) {
    throw new ApiError(400, "Invalid role ID");
  }

  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  const modules = await findActiveModulesWithComponents();

  // Super Admin always has full access.
  // We do not need to save individual permission documents.
  if (isSuperAdmin(role)) {
    return {
      role,
      isLocked: true,
      menus: modules.map((module) => ({
        _id: module._id,
        moduleName: module.moduleName,
        moduleKey: module.moduleKey,
        moduleUrl: module.moduleUrl,
        moduleIcon: module.moduleIcon,
        menuType: module.menuType,
        parentModuleId: module.parentModuleId,
        moduleOrder: module.moduleOrder,
        components: module.components.map((component) => ({
          _id: component._id,
          componentName: component.componentName,
          componentKey: component.componentKey,
          componentOrder: component.componentOrder,
          isEnabled: true,
        })),
      })),
    };
  }

  const savedPermissions = await findPermissionsByRoleId(roleId);

  const permissionMap = new Map(
    savedPermissions.map((permission) => [
      permission.componentId.toString(),
      permission.isEnabled,
    ])
  );

  return {
    role,
    isLocked: false,
    menus: modules.map((module) => ({
      _id: module._id,
      moduleName: module.moduleName,
      moduleKey: module.moduleKey,
      moduleUrl: module.moduleUrl,
      moduleIcon: module.moduleIcon,
      menuType: module.menuType,
      parentModuleId: module.parentModuleId,
      moduleOrder: module.moduleOrder,
      components: module.components.map((component) => ({
        _id: component._id,
        componentName: component.componentName,
        componentKey: component.componentKey,
        componentOrder: component.componentOrder,
        isEnabled:
          permissionMap.get(component._id.toString()) ?? false,
      })),
    })),
  };
}

// --------------------------------------------------
// UPDATE ROLE PERMISSIONS
// --------------------------------------------------

async function updateRolePermissions(roleId, permissions) {
  if (!mongoose.isValidObjectId(roleId)) {
    throw new ApiError(400, "Invalid role ID");
  }

  if (!Array.isArray(permissions)) {
    throw new ApiError(400, "Permissions must be an array");
  }

  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  if (!role.isActive) {
    throw new ApiError(400, "Cannot update permissions for an inactive role");
  }

  if (isSuperAdmin(role)) {
    throw new ApiError(
      403,
      "Super Admin permissions cannot be modified"
    );
  }

  // Validate IDs and duplicate components before starting the transaction.
  const componentIds = permissions.map((item) => item.componentId);
  const moduleIds = [...new Set(permissions.map((item) => item.moduleId))];

  const seenComponentIds = new Set();

  for (const permission of permissions) {
    if (
      !mongoose.isValidObjectId(permission.moduleId) ||
      !mongoose.isValidObjectId(permission.componentId)
    ) {
      throw new ApiError(400, "Invalid module ID or component ID");
    }

    if (typeof permission.isEnabled !== "boolean") {
      throw new ApiError(
        400,
        "isEnabled must be either true or false"
      );
    }

    if (seenComponentIds.has(permission.componentId.toString())) {
      throw new ApiError(
        400,
        "Duplicate component IDs are not allowed"
      );
    }

    seenComponentIds.add(permission.componentId.toString());
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const [activeModules, components] = await Promise.all([
        findActiveModulesByIds(moduleIds, session),
        findComponentsByIds(componentIds, session),
      ]);

      if (activeModules.length !== moduleIds.length) {
        throw new ApiError(
          400,
          "One or more modules do not exist or are inactive"
        );
      }

      if (components.length !== componentIds.length) {
        throw new ApiError(
          400,
          "One or more components do not exist"
        );
      }

      const moduleIdSet = new Set(
        activeModules.map((module) => module._id.toString())
      );

      const componentMap = new Map(
        components.map((component) => [
          component._id.toString(),
          component,
        ])
      );

      for (const permission of permissions) {
        const component = componentMap.get(
          permission.componentId.toString()
        );

        if (!moduleIdSet.has(permission.moduleId.toString())) {
          throw new ApiError(
            400,
            "Permission contains an invalid or inactive module"
          );
        }

        if (
          !component ||
          component.moduleId.toString() !== permission.moduleId.toString()
        ) {
          throw new ApiError(
            400,
            "The component does not belong to the supplied module"
          );
        }
      }

      // First switch off all existing permissions for this role.
      // Then apply the new configuration.
      // Both operations happen inside the same transaction.
      await disableAllRolePermissions(roleId, session);

      await bulkUpsertPermissions(
        permissions,
        roleId,
        session
      );
    });

    return await getRolePermissions(roleId);
  } finally {
    await session.endSession();
  }
}

export {
  getPermissionRoles,
  getRolePermissions,
  updateRolePermissions,
};
