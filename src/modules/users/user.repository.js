
import { User } from "./user.schema.js";

// Create a user
function createUser(userData) {
  return User.create(userData);
}

// Find user by email
function findUserByEmail(email) {
  return User.findOne({ email });
}

// Count users (used during initial admin creation / filtered counts)
function countUsers(filter = {}) {
  return User.countDocuments(filter);
}

async function buildUserSearchFilter(search) {
  const trimmed = search.trim();
  const regex = { $regex: trimmed, $options: "i" };

  // Support search by full name, email, or role name.
  const { Role } = await import("../roles/role.schema.js");
  const matchingRoles = await Role.find({ roleName: regex }).select("_id").lean();
  const roleIds = matchingRoles.map((role) => role._id);

  const orConditions = [{ fullName: regex }, { email: regex }];
  if (roleIds.length > 0) {
    orConditions.push({ roleId: { $in: roleIds } });
  }

  return { $or: orConditions };
}

// Get all users (supports optional search/status/role/pagination for list & pickers)
async function findAllUsers({ search, isActive, roleId, skip = 0, limit } = {}) {
  const filter = {};

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  if (roleId) {
    filter.roleId = roleId;
  }

  if (search?.trim()) {
    Object.assign(filter, await buildUserSearchFilter(search));
  }

  let query = User.find(filter)
    .select("-passwordHash")
    .populate("roleId", "roleName")
    .sort({ createdAt: -1 });

  if (typeof skip === "number" && skip > 0) {
    query = query.skip(skip);
  }

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  return query;
}

// Get one user by ID
function findUserById(userId) {
  return User.findById(userId)
    .select("-passwordHash")
    .populate("roleId", "roleName");
}

// Update user details
function updateUser(userId, updateData) {
  return User.findByIdAndUpdate(
    userId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    }
  )
    .select("-passwordHash")
    .populate("roleId", "roleName");
}

// Activate or deactivate user
function updateUserStatus(userId, isActive) {
  return User.findByIdAndUpdate(
    userId,
    { $set: { isActive } },
    {
      new: true,
      runValidators: true,
    }
  )
    .select("-passwordHash")
    .populate("roleId", "roleName");
}


// Count users assigned to a particular role
async function countUsersByRoleId(roleId) {
  return User.countDocuments({ roleId });
}



export {
  createUser,
  findUserByEmail,
  countUsers,
  findAllUsers,
  findUserById,
  updateUser,
  updateUserStatus,
  countUsersByRoleId
};
