
import { User } from "./user.schema.js";

// Create a user
function createUser(userData) {
  return User.create(userData);
}

// Find user by email
function findUserByEmail(email) {
  return User.findOne({ email });
}

// Count users (used during initial admin creation)
function countUsers() {
  return User.countDocuments();
}

// Get all users
function findAllUsers() {
  return User.find()
    .select("-passwordHash")
    .populate("roleId", "roleName")
    .sort({ createdAt: -1 });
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
