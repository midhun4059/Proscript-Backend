
import {
  findRoleByName,
  createRole,
  upsertDefaultRole,
  findRoleById,
  findAllRoles,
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

// Get all roles
async function getAllRoles() {
  return findAllRoles();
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

  if (updateData.description !== undefined) {
    allowedUpdates.description = updateData.description;
  }

  if (updateData.defaultPageModuleId !== undefined) {
    allowedUpdates.defaultPageModuleId =
      updateData.defaultPageModuleId || null;
  }

  // Role name can only be changed for custom roles
  if (
    updateData.roleName !== undefined &&
    updateData.roleName.trim() !== role.roleName
  ) {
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

    const newRoleName = updateData.roleName.trim();
    const existingRole = await findRoleByName(newRoleName);

    if (existingRole) {
      throw new ApiError(409, "Role name already exists");
    }

    allowedUpdates.roleName = newRoleName;
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  return updateRole(roleId, allowedUpdates);
}

// Activate or deactivate a role
async function changeRoleStatus(roleId, isActive) {
  const role = await findRoleById(roleId);

  if (!role) {
    throw new ApiError(404, "Role not found");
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

  return updateRoleStatus(roleId, isActive);
}

export {
  ensureDefaultRoles,
  createNewRole,
  getAllRoles,
  getRoleDetails,
  updateRoleDetails,
  changeRoleStatus,
};
