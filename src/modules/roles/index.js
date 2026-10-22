/**
 * Roles Module
 * - Role schema/model
 * - Role repositories for database operations
 * - Role services for business logic
 * - Initialization of default roles
 */

// Schema
export { Role } from "./role.schema.js";

// Repository
export {
  findRoleByName,
  createRole,
  findRolesByNames,
} from "./role.repository.js";

// Service
export { ensureDefaultRoles } from "./role.service.js";
