
import {
  findRoleByName,
  createRole,
  upsertDefaultRole,
  findRoleById,
  findAllRoles,
  countRoles,
  updateRole,
  updateRoleStatus,
} from "./role.repository.js";

import { countUsersByRoleId } from "../users/user.repository.js";
import { ApiError } from "../../utils/apiError.js";

// Default roles created when the server starts
const DEFAULT_ROLES = [
  "Super Admin",
  "Doctor",
  "Front Office",
];

// Compare MongoDB IDs safely
function normalizeId(value) {
  return value ? value.toString() : null;
}

// Compare values without treating undefined and null as identical
function isSameValue(first, second) {
  return first === second;
}

// Create default roles if they do not exist
async function ensureDefaultRoles() {
  await Promise.all(
    DEFAULT_ROLES.map((roleName) =>
      upsertDefaultRole(roleName)
    )
  );
}

// Create custom role
async function createNewRole(roleData) {
  const roleName = roleData.roleName.trim();

  const existingRole = await findRoleByName(roleName);

  if (existingRole) {
    throw new ApiError(409, "Role already exists");
  }

  const role = await createRole({
    roleName,
    description: roleData.description || "",
    defaultPageModuleId: roleData.defaultPageModuleId || null,
    isSystem: false,
    isActive: true,
  });

  return role;
}

// Get all roles (supports optional search/status/pagination; backward-compatible)
async function getAllRoles(query = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  // Only paginated object when page is explicitly requested (keeps /roles array shape for pickers).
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

  if (!hasPagination) {
    return findAllRoles(filters);
  }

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

  const [roles, filteredTotalRoles, activeRoles, totalRoles] = await Promise.all([
    findAllRoles(filters),
    countRoles(listFilter),
    countRoles({ isActive: true }),
    countRoles({}),
  ]);

  return {
    roles,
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
    },
  };
}

// Get role by ID
async function getRoleDetails(roleId) {
  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  return role;
}

// Update role

async function updateRoleDetails(roleId, updateData) {
  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  const allowedUpdates = {};

  // Description
  if (updateData.description !== undefined) {
    const newDescription = updateData.description.trim();
    const currentDescription = role.description || "";

    if (!isSameValue(newDescription, currentDescription)) {
      allowedUpdates.description = newDescription;
    }
  }

  // Default landing page module
  if (updateData.defaultPageModuleId !== undefined) {
    const newModuleId = normalizeId(updateData.defaultPageModuleId);
    const currentModuleId = normalizeId(role.defaultPageModuleId);

    if (newModuleId !== currentModuleId) {
      allowedUpdates.defaultPageModuleId =
        updateData.defaultPageModuleId || null;
    }
  }

  // Role name can only be changed for custom roles
  if (updateData.roleName !== undefined) {
    const newRoleName = updateData.roleName.trim();

    if (newRoleName !== role.roleName) {
      if (role.isSystem) {
        throw new ApiError(
          403,
          "System role names cannot be changed"
        );
      }

      const assignedUsers = await countUsersByRoleId(roleId);

      if (assignedUsers > 0) {
        throw new ApiError(
          409,
          "Cannot rename a role that is assigned to users"
        );
      }

      const existingRole = await findRoleByName(newRoleName);

      if (existingRole && existingRole._id.toString() !== roleId.toString()) {
        throw new ApiError(409, "Role name already exists");
      }

      allowedUpdates.roleName = newRoleName;
    }
  }

  // No actual changes detected
  if (Object.keys(allowedUpdates).length === 0) {
    return {
      role,
      changed: false,
      message: "No changes detected. Role information is already up to date.",
    };
  }

  const updatedRole = await updateRole(roleId, allowedUpdates);

  if (!updatedRole) {
    throw new ApiError(404, "Role not found");
  }

  return {
    role: updatedRole,
    changed: true,
    message: "Role updated successfully.",
  };
}


// Activate or deactivate a role
async function changeRoleStatus(roleId, isActive) {
  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
  }

  // Check whether the requested status is already applied
  if (role.isActive === isActive) {
    return {
      role,
      changed: false,
      message: `Role is already ${isActive ? "active" : "inactive"}. No changes detected.`,
    };
  }

  if (role.isSystem) {
    throw new ApiError(
      403,
      "System roles cannot be deactivated"
    );
  }

  if (!isActive) {
    const assignedUsers = await countUsersByRoleId(roleId);

    if (assignedUsers > 0) {
      throw new ApiError(
        409,
        "Cannot deactivate a role assigned to users"
      );
    }
  }

  const updatedRole = await updateRoleStatus(roleId, isActive);

  if (!updatedRole) {
    throw new ApiError(404, "Role not found");
  }

  return {
    role: updatedRole,
    changed: true,
    message: `Role ${isActive ? "activated" : "deactivated"} successfully.`,
  };
}


export {
  ensureDefaultRoles,
  createNewRole,
  getAllRoles,
  getRoleDetails,
  updateRoleDetails,
  changeRoleStatus,
};
