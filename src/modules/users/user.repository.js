
import { User } from "./user.schema.js";

function createUser(userData) {
  return User.create(userData);
}

function findUserByEmail(email) {
  return User.findOne({ email });
}

function findUserById(userId) {
  return User.findById(userId);
}

function countUsers() {
  return User.countDocuments();
}

function findAllUsers() {
  return User.find()
    .select("-passwordHash")
    .populate("roleId", "roleName");
}

export {
  createUser,
  findUserByEmail,
  findUserById,
  countUsers,
  findAllUsers,
};
