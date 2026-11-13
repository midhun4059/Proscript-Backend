
import {
  getPermissionRoles,
  getRolePermissions,
  updateRolePermissions,
} from "./permission.service.js";

async function getPermissionRolesController(request, response) {
  const roles = await getPermissionRoles();

  return response.status(200).json({
    success: true,
    message: "Roles fetched successfully",
    data: roles,
  });
}

async function getRolePermissionsController(request, response) {
  const { roleId } = request.params;

  const data = await getRolePermissions(roleId);

  return response.status(200).json({
    success: true,
    message: "Role permissions fetched successfully",
    data,
  });
}

async function updateRolePermissionsController(request, response) {
  const { roleId } = request.params;
  const { permissions } = request.body;

  const data = await updateRolePermissions(roleId, permissions);

  return response.status(200).json({
    success: true,
    message: "Role permissions updated successfully",
    data,
  });
}

export {
  getPermissionRolesController,
  getRolePermissionsController,
  updateRolePermissionsController,
};
