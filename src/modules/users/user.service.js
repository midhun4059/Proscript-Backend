
import bcrypt from "bcryptjs";

import { ApiError } from "../../utils/apiError.js";
import { env } from "../../config/env.js";

import {
  createUser as saveUser,
  findUserByEmail,
  countUsers,
  findAllUsers as fetchAllUsers,
  findUserById as fetchUserById,
  updateUser as updateUserRecord,
  updateUserStatus as updateUserStatusRecord,
} from "./user.repository.js";

import {
  findRoleByName,
  findRoleById,
} from "../roles/role.repository.js";

import { sanitizeUser } from "../../helpers/user.helper.js";

// Create the first Super Admin account
async function createInitialAdmin({
  fullName,
  email,
  password,
  bootstrapSecret,
}) {
  // 1. Verify the bootstrap secret
  if (
    !env.bootstrapSecret ||
    bootstrapSecret !== env.bootstrapSecret
  ) {
    throw new ApiError(403, "Invalid bootstrap credentials");
  }

  // 2. Allow only the first user
  const userCount = await countUsers();

  if (userCount > 0) {
    throw new ApiError(
      403,
      "Initial administrator has already been created"
    );
  }

  // 3. Normalize email
  const normalizedEmail = email.trim().toLowerCase();

  // 4. Check duplicate email
  const existingUser = await findUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new ApiError(409, "Email already exists");
  }

  // 5. Find Super Admin role
  const superAdminRole = await findRoleByName("Super Admin");

  if (!superAdminRole) {
    throw new ApiError(404, "Super Admin role not found");
  }

  // 6. Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // 7. Create initial administrator
  const user = await saveUser({
    fullName,
    email: normalizedEmail,
    passwordHash,
    roleId: superAdminRole._id,
    isActive: true,
  });

  return sanitizeUser(user);
}


// Create additional users
async function createUser({
  fullName,
  email,
  password,
  roleId,
}) {
  // 1. Normalize email
  const normalizedEmail = email.trim().toLowerCase();

  // 2. Check duplicate email
  const existingUser = await findUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new ApiError(409, "Email already exists");
  }

  // 3. Check whether role exists
  const role = await findRoleById(roleId);

  if (!role || role.isActive === false) {
    throw new ApiError(400, "Invalid or inactive role");
  }

  // 4. Hash password
  const passwordHash = await bcrypt.hash(password, 12);

  // 5. Save user
  const user = await saveUser({
    fullName,
    email: normalizedEmail,
    passwordHash,
    roleId: role._id,
    isActive: true,
  });

  return sanitizeUser(user);
}


// Get all users
async function getAllUsers() {
  const users = await fetchAllUsers();

  return users;
}

// Get one user by ID
async function getUserById(userId) {
  const user = await fetchUserById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  return user;
}

// Update user details
async function updateUser(userId, updateData) {
  // 1. Check whether user exists
  const existingUser = await fetchUserById(userId);

  if (!existingUser) {
    throw new ApiError(404, "User not found");
  }

  // 2. Prepare only permitted fields
  const allowedUpdates = {};

  if (updateData.fullName !== undefined) {
    allowedUpdates.fullName = updateData.fullName.trim();
  }

  if (updateData.email !== undefined) {
    const normalizedEmail = updateData.email.trim().toLowerCase();

    // 3. Check duplicate email
    const emailExists = await findUserByEmail(normalizedEmail);

    if (
      emailExists &&
      emailExists._id.toString() !== userId
    ) {
      throw new ApiError(409, "Email already exists");
    }

    allowedUpdates.email = normalizedEmail;
  }

  if (updateData.roleId !== undefined) {
    const role = await findRoleById(updateData.roleId);

    if (!role || role.isActive === false) {
      throw new ApiError(400, "Invalid or inactive role");
    }

    allowedUpdates.roleId = role._id;
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  // 4. Update database
  const updatedUser = await updateUserRecord(
    userId,
    allowedUpdates
  );

  return updatedUser;
}

// Activate or deactivate user
async function updateUserStatus(userId, isActive, currentUserId) {
  // 1. Prevent self-deactivation
  if (
    !isActive &&
    currentUserId.toString() === userId
  ) {
    throw new ApiError(
      400,
      "You cannot deactivate your own account"
    );
  }

  // 2. Check whether user exists
  const existingUser = await fetchUserById(userId);

  if (!existingUser) {
    throw new ApiError(404, "User not found");
  }

  // 3. Update status
  const updatedUser = await updateUserStatusRecord(
    userId,
    isActive
  );

  return updatedUser;
}


export {
  createInitialAdmin,
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateUserStatus,
};