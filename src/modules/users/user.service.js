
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


// Get all users (supports optional search/status/role/pagination; picker-friendly)
async function getAllUsers(query = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  // Only return paginated object when page is explicitly requested.
  // (limit-only is used by pickers and should remain array-compatible.)
  const hasPagination = Number.isFinite(rawPage) && rawPage > 0;

  const page = hasPagination ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 100) : undefined;
  const skip = limit ? (page - 1) * limit : 0;

  let isActive;
  if (query.isActive !== undefined) {
    if (query.isActive === "true") isActive = true;
    else if (query.isActive === "false") isActive = false;
  }

  const filters = {
    search: typeof query.search === "string" ? query.search : undefined,
    isActive,
    roleId: typeof query.roleId === "string" && query.roleId.trim() ? query.roleId.trim() : undefined,
    skip,
    limit,
  };

  // Backward-compatible shape for existing callers (e.g. picker expects an array).
  if (!hasPagination) {
    // cap picker/legacy unpaginated limit
    if (!filters.limit) {
      // no explicit limit: return all (legacy behavior)
    }
    return fetchAllUsers(filters);
  }

  const listFilter = {
    ...(typeof isActive === "boolean" ? { isActive } : {}),
    ...(filters.roleId ? { roleId: filters.roleId } : {}),
    ...(filters.search?.trim()
      ? await (async () => {
          const { Role } = await import("../roles/role.schema.js");
          const regex = { $regex: filters.search.trim(), $options: "i" };
          const matchingRoles = await Role.find({ roleName: regex }).select("_id").lean();
          const roleIds = matchingRoles.map((role) => role._id);
          const or = [{ fullName: regex }, { email: regex }];
          if (roleIds.length > 0) or.push({ roleId: { $in: roleIds } });
          return { $or: or };
        })()
      : {}),
  };

  const [users, filteredTotalUsers, activeUsers, totalUsers] = await Promise.all([
    fetchAllUsers(filters),
    countUsers(listFilter),
    countUsers({ isActive: true }),
    countUsers({}),
  ]);

  return {
    users,
    pagination: {
      totalUsers: filteredTotalUsers,
      currentPage: page,
      totalPages: limit ? Math.max(Math.ceil(filteredTotalUsers / limit), 1) : 1,
      limit: limit ?? filteredTotalUsers,
    },
    summary: {
      totalUsers,
      activeUsers,
      inactiveUsers: Math.max(totalUsers - activeUsers, 0),
    },
  };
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