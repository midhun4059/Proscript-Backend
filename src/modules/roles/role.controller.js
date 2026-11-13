
import {
  createNewRole,
  getAllRoles,
  getRoleDetails,
  updateRoleDetails,
  changeRoleStatus,
} from "./role.service.js";

import { HTTP_STATUS } from "../../constants/httpStatus.js";

// Create role
async function createRoleController(request, response) {
  const role = await createNewRole(request.body);

  return response.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: "Role created successfully",
    data: role,
  });
}

// Get all roles
async function getAllRolesController(request, response) {
  const roles = await getAllRoles();

  return response.status(HTTP_STATUS.OK).json({
    success: true,
    message: "Roles fetched successfully",
    data: roles,
  });
}

// Get one role
async function getRoleByIdController(request, response) {
  const role = await getRoleDetails(request.params.id);

  return response.status(HTTP_STATUS.OK).json({
    success: true,
    message: "Role fetched successfully",
    data: role,
  });
}

// Update role
async function updateRoleController(request, response) {
  const role = await updateRoleDetails(
    request.params.id,
    request.body
  );

  return response.status(HTTP_STATUS.OK).json({
    success: true,
    message: "Role updated successfully",
    data: role,
  });
}

// Activate / deactivate role
async function updateRoleStatusController(request, response) {
  const role = await changeRoleStatus(
    request.params.id,
    request.body.isActive
  );

  return response.status(HTTP_STATUS.OK).json({
    success: true,
    message: "Role status updated successfully",
    data: role,
  });
}

export {
  createRoleController,
  getAllRolesController,
  getRoleByIdController,
  updateRoleController,
  updateRoleStatusController,
};
