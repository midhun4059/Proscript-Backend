
import {
  createNewRole,
  getAllRoles,
  getRoleDetails,
  updateRoleDetails,
  changeRoleStatus,
} from "./role.service.js";

import { HTTP_STATUS } from "../../constants/httpStatus.js";
import { sendSuccess } from "../../utils/apiResponse.js";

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
  const roles = await getAllRoles(request.query);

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

async function updateRoleController(request, response) {
  const result = await updateRoleDetails(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    result.message,
    {
      role: result.role,
      changed: result.changed,
    },
    HTTP_STATUS.OK,
  );
}

// Activate / deactivate role
async function updateRoleStatusController(request, response) {
  const result = await changeRoleStatus(
    request.params.id,
    request.body.isActive
  );

  return sendSuccess(
    response,
    result.message,
    {
      role: result.role,
      changed: result.changed,
    },
    HTTP_STATUS.OK,
  );
}

export {
  createRoleController,
  getAllRolesController,
  getRoleByIdController,
  updateRoleController,
  updateRoleStatusController,
};
