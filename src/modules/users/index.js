/**
 * Users Module
 * - User schema/model
 * - User repositories for database operations
 * - User services for business logic
 * - User controllers for request handling
 * - User routes for API endpoints
 */

// Schema
export { User } from "./user.schema.js";

// Repository
// export { } from './user.repository.js';

// Service
// export { } from './user.service.js';

// Routes
// export { userRouter } from './user.routes.js';



export { User } from "./user.schema.js";

export {
  createInitialAdmin,
  createUser,
} from "./user.service.js";

export { userRouter } from "./user.routes.js";
