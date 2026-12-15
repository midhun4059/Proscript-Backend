import mongoose from "mongoose";
import { ApiError } from "../../utils/apiError.js";

import {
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
} from "./permission.repository.js";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function isSuperAdmin(role) {
  return role.roleName === "Super Admin";
}

function validateRoleId(roleId) {
  if (!mongoose.isValidObjectId(roleId)) {
    throw new ApiError(400, "Invalid role ID");
  }
}

async function getValidRole(roleId) {
  validateRoleId(roleId);

  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  if (role.isActive === false) {
    throw new ApiError(
      400,
      "Cannot manage permissions for an inactive role"
    );
  }

  if (isSuperAdmin(role)) {
    throw new ApiError(
      403,
      "Super Admin permissions cannot be modified"
    );
  }

  return role;
}

function validatePermissionPayload(permissions) {
  if (!Array.isArray(permissions)) {
    throw new ApiError(400, "Permissions must be an array");
  }

  if (permissions.length === 0) {
    throw new ApiError(
      400,
      "At least one permission must be provided"
    );
  }

  const seenComponentIds = new Set();

  for (const permission of permissions) {
    if (
      !permission ||
      !mongoose.isValidObjectId(permission.moduleId) ||
      !mongoose.isValidObjectId(permission.componentId)
    ) {
      throw new ApiError(
        400,
        "Invalid module ID or component ID"
      );
    }

    if (typeof permission.isEnabled !== "boolean") {
      throw new ApiError(
        400,
        "isEnabled must be either true or false"
      );
    }

    const componentId = permission.componentId.toString();

    if (seenComponentIds.has(componentId)) {
      throw new ApiError(
        400,
        "Duplicate component IDs are not allowed"
      );
    }

    seenComponentIds.add(componentId);
  }

  return {
    componentIds: permissions.map((item) => item.componentId),
    moduleIds: [
      ...new Set(permissions.map((item) => item.moduleId.toString())),
    ],
    componentIdSet: seenComponentIds,
  };
}

// Validates that every submitted component belongs to its supplied module.
async function validateModuleComponentRelations(
  permissions,
  moduleIds,
  componentIds,
  session
) {
const activeModules = await findActiveModulesByIds(
  moduleIds,
  session
);

const components = await findComponentsByIds(
  componentIds,
  session
);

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

  const activeModuleIdSet = new Set(
    activeModules.map((module) => module._id.toString())
  );

  const componentMap = new Map(
    components.map((component) => [
      component._id.toString(),
      component,
    ])
  );

  for (const permission of permissions) {
    const moduleId = permission.moduleId.toString();
    const componentId = permission.componentId.toString();

    const component = componentMap.get(componentId);

    if (!activeModuleIdSet.has(moduleId)) {
      throw new ApiError(
        400,
        "Permission contains an invalid or inactive module"
      );
    }

    if (
      !component ||
      component.moduleId.toString() !== moduleId
    ) {
      throw new ApiError(
        400,
        "The component does not belong to the supplied module"
      );
    }
  }

  return { activeModules, components };
}

// --------------------------------------------------
// GET ALL ROLES FOR PERMISSION MANAGEMENT
// --------------------------------------------------

async function getPermissionRoles(query = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  // Only paginated object when page is explicitly requested (keeps callers expecting array compatible).
  const hasPagination = Number.isFinite(rawPage) && rawPage > 0;

  const page = hasPagination ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), 100)
      : undefined;
  const skip = limit ? (page - 1) * limit : 0;

  let isActive;
  if (query.isActive !== undefined) {
    if (query.isActive === "true") isActive = true;
    else if (query.isActive === "false") isActive = false;
  }

  const filters = {
    search: typeof query.search === "string" ? query.search : undefined,
    isActive,
    skip,
    limit,
  };

  const listFilter = {
    ...(typeof isActive === "boolean" ? { isActive } : {}),
    ...(filters.search?.trim()
      ? {
          $or: [
            { roleName: { $regex: filters.search.trim(), $options: "i" } },
            { description: { $regex: filters.search.trim(), $options: "i" } },
          ],
        }
      : {}),
  };

  const [roles, permissionCounts, filteredTotalRoles, activeRoles, totalRoles, allRolesForSummary] =
    await Promise.all([
      findAllRoles(filters),
      findPermissionCountsByRoleIds(),
      hasPagination ? countRoles(listFilter) : Promise.resolve(0),
      hasPagination ? countRoles({ isActive: true }) : Promise.resolve(0),
      hasPagination ? countRoles({}) : Promise.resolve(0),
      hasPagination ? findAllRoles({}) : Promise.resolve([]),
    ]);

  const permissionCountMap = new Map(
    permissionCounts.map((item) => [
      item._id.toString(),
      item.count,
    ])
  );

  const mapRole = (role) => {
    const superAdmin = isSuperAdmin(role);
    const permissionCount = permissionCountMap.get(role._id.toString()) || 0;

    return {
      ...role,
      permissionCount,
      permissionConfigured: superAdmin || permissionCount > 0,
      isLocked: superAdmin,
    };
  };

  const mapped = roles.map(mapRole);

  if (!hasPagination) {
    return mapped;
  }

  const configuredRoles = allRolesForSummary.reduce((count, role) => {
    const superAdmin = isSuperAdmin(role);
    const permissionCount = permissionCountMap.get(role._id.toString()) || 0;
    return superAdmin || permissionCount > 0 ? count + 1 : count;
  }, 0);

  return {
    roles: mapped,
    pagination: {
      totalRoles: filteredTotalRoles,
      currentPage: page,
      totalPages: limit ? Math.max(Math.ceil(filteredTotalRoles / limit), 1) : 1,
      limit: limit ?? filteredTotalRoles,
    },
    summary: {
      totalRoles,
      activeRoles,
      inactiveRoles: Math.max(totalRoles - activeRoles, 0),
      configuredRoles,
      pendingRoles: Math.max(totalRoles - configuredRoles, 0),
    },
  };
} 

// --------------------------------------------------
// GET PERMISSIONS FOR A SPECIFIC ROLE
// --------------------------------------------------

async function getRolePermissions(roleId) {
  validateRoleId(roleId);

  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  const modules = await findActiveModulesWithComponents();

  // Super Admin always gets every component enabled.
  // No permission documents are stored for this role.
  if (isSuperAdmin(role)) {
    return {
      role,
      permissionConfigured: true,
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

  const [savedPermissions, permissionCount] = await Promise.all([
    findPermissionsByRoleId(roleId),
    countPermissionsByRoleId(roleId),
  ]);

  const permissionMap = new Map(
    savedPermissions.map((permission) => [
      permission.componentId.toString(),
      permission.isEnabled,
    ])
  );

  return {
    role,
    permissionConfigured: permissionCount > 0,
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

        // If no permission document exists, default to OFF.
        isEnabled:
          permissionMap.get(component._id.toString()) ?? false,
      })),
    })),
  };
}

// --------------------------------------------------
// POST: CREATE INITIAL PERMISSION CONFIGURATION
// --------------------------------------------------

async function createRolePermissions(roleId, permissions) {
  const role = await getValidRole(roleId);

  const {
    componentIds,
    moduleIds,
    componentIdSet,
  } = validatePermissionPayload(permissions);

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Do not allow creating an initial configuration twice.
      const existingCount = await countPermissionsByRoleId(
        roleId,
        session
      );

      if (existingCount > 0) {
        throw new ApiError(
          409,
          "Permission configuration already exists. Use PATCH to update it."
        );
      }

      await validateModuleComponentRelations(
        permissions,
        moduleIds,
        componentIds,
        session
      );

      // Require every currently active component to be submitted.
      // This includes components with isEnabled: false.
      const activeModules = await findActiveModulesWithComponents(
        session
      );

      const expectedComponentIds = new Set(
        activeModules.flatMap((module) =>
          module.components.map((component) => component._id.toString())
        )
      );

      if (expectedComponentIds.size !== componentIdSet.size) {
        throw new ApiError(
          400,
          "Initial configuration must include every active component"
        );
      }

      for (const componentId of expectedComponentIds) {
        if (!componentIdSet.has(componentId)) {
          throw new ApiError(
            400,
            "Initial configuration is missing one or more active components"
          );
        }
      }

      await createPermissions(permissions, role._id, session);
    });

    return await getRolePermissions(roleId);
  } catch (error) {
    // The unique index is the final protection against concurrent POSTs.
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "Permission configuration already exists. Use PATCH to update it."
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// PATCH: UPDATE ONLY MODIFIED PERMISSIONS
// --------------------------------------------------

async function updateRolePermissions(roleId, permissions) {
  const role = await getValidRole(roleId);

  const {
    componentIds,
    moduleIds,
  } = validatePermissionPayload(permissions);

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // PATCH is allowed only after the initial POST.
      const existingCount = await countPermissionsByRoleId(
        roleId,
        session
      );

      if (existingCount === 0) {
        throw new ApiError(
          404,
          "Permission configuration not found. Create it using POST first."
        );
      }

      await validateModuleComponentRelations(
        permissions,
        moduleIds,
        componentIds,
        session
      );

      // Only submitted components are updated.
      // All other permission records remain unchanged.
      await bulkUpsertPermissions(
        permissions,
        role._id,
        session
      );
    });

    return await getRolePermissions(roleId);
  } finally {
    await session.endSession();
  }
}

// --------------------------------------------------
// CURRENT USER NAVIGATION PERMISSIONS (LEAN SHAPE)
// --------------------------------------------------
// The application shell only needs the menu metadata and, per component,
// the permission key and whether it is enabled. Component IDs, names and
// order stay in getRolePermissions() for the Super Admin permission matrix.
function toNavigationPermissions({
  role,
  permissionConfigured,
  isLocked,
  menus,
}) {
  return {
    role: {
      _id: role._id,
      roleName: role.roleName,
      defaultPageModuleId: role.defaultPageModuleId ?? null,
    },

    permissionConfigured,
    isLocked,

    menus: menus.map((module) => ({
      _id: module._id,
      moduleName: module.moduleName,
      moduleKey: module.moduleKey,
      moduleUrl: module.moduleUrl,
      moduleIcon: module.moduleIcon,
      menuType: module.menuType,
      parentModuleId: module.parentModuleId,
      moduleOrder: module.moduleOrder,

      components: module.components.map((component) => ({
        componentKey: component.componentKey,
        isEnabled: component.isEnabled,
      })),
    })),
  };
}

export {
  getPermissionRoles,
  getRolePermissions,
  toNavigationPermissions,
  createRolePermissions,
  updateRolePermissions,
};