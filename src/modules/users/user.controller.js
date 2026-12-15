
import {
  createInitialAdmin,
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateUserStatus,
} from "./user.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// Create initial Super Admin
async function createInitialAdminController(request, response) {
  const user = await createInitialAdmin({
    ...request.body,
    bootstrapSecret: request.headers["x-bootstrap-secret"],
  });

  return sendSuccess(
    response,
    "Initial administrator created successfully",
    user,
    HTTP_STATUS.CREATED
  );
}

// Create user
async function createUserController(request, response) {
  const user = await createUser(request.body);

  return sendSuccess(
    response,
    "User created successfully",
    user,
    HTTP_STATUS.CREATED
  );
}

// Get all users
async function getAllUsersController(request, response) {
  const users = await getAllUsers(request.query);

  return sendSuccess(
    response,
    "Users retrieved successfully",
    users,
    HTTP_STATUS.OK
  );
}

// Get user by ID
async function getUserByIdController(request, response) {
  const user = await getUserById(request.params.id);

  return sendSuccess(
    response,
    "User retrieved successfully",
    user,
    HTTP_STATUS.OK
  );
}

// Update user details
async function updateUserController(request, response) {
  const user = await updateUser(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    "User updated successfully",
    user,
    HTTP_STATUS.OK
  );
}

// Activate / Deactivate user
async function updateUserStatusController(request, response) {
  const user = await updateUserStatus(
    request.params.id,
    request.body.isActive,
    request.user.sub
  );

  return sendSuccess(
    response,
    "User status updated successfully",
    user,
    HTTP_STATUS.OK
  );
}

export {
  createInitialAdminController,
  createUserController,
  getAllUsersController,
  getUserByIdController,
  updateUserController,
  updateUserStatusController,
};
