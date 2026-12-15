import {
  getPermissionRoles,
  getRolePermissions,
  createRolePermissions,
  updateRolePermissions,
} from "./permission.service.js";

// GET /api/permissions/roles

//in this role route the resposne only comes with role name  .Add count of permissions for each role in the response. This will help the frontend to show the number of permissions configured for each role.
async function getPermissionRolesController(request, response) {
  const roles = await getPermissionRoles(request.query);

  return response.status(200).json({
    success: true,
    message: "Roles fetched successfully",
    data: roles,
  });
}

// GET /api/permissions/roles/:roleId
async function getRolePermissionsController(request, response) {
  const { roleId } = request.params;

  const data = await getRolePermissions(roleId);

  return response.status(200).json({
    success: true,
    message: "Role permissions fetched successfully",
    data,
  });
}

// POST /api/permissions/roles/:roleId
async function createRolePermissionsController(request, response) {
  const { roleId } = request.params;
  const { permissions } = request.body;

  const data = await createRolePermissions(roleId, permissions);

  return response.status(201).json({
    success: true,
    message: "Role permissions created successfully",
    data,
  });
}

// PATCH /api/permissions/roles/:roleId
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
  createRolePermissionsController,
  updateRolePermissionsController,
};