
/**
 * Users Module
 */

// Schema
export { User } from "./user.schema.js";

// Repository
export {
  createUser as createUserRepository,
  findUserByEmail,
  countUsers,
  findAllUsers,
  findUserById,
  updateUser as updateUserRepository,
  updateUserStatus as updateUserStatusRepository,
} from "./user.repository.js";

// Service
export {
  createInitialAdmin,
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateUserStatus,
} from "./user.service.js";

// Routes
export { userRouter } from "./user.routes.js";
