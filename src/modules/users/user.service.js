
import bcrypt from "bcryptjs";

import { ApiError } from "../../utils/apiError.js";
import { env } from "../../config/env.js";

import {
  createUser as saveUser,
  findUserByEmail,
  countUsers,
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

export {
  createInitialAdmin,
  createUser,
};
