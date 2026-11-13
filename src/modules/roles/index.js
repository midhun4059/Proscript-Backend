
/**
 * Roles Module
 * - Role schema/model
 * - Role repositories
 * - Role services
 * - Role controllers
 * - Role routes
 * - Default role initialization
 */

// Schema
export { Role } from "./role.schema.js";

// Repository
export {
  findRoleByName,
  createRole,
  findRolesByNames,
  upsertDefaultRole,
  findRoleById,
  findAllRoles,
  updateRole,
  updateRoleStatus,
} from "./role.repository.js";

// Service
export {
  ensureDefaultRoles,
  createNewRole,
  getAllRoles,
  getRoleDetails,
  updateRoleDetails,
  changeRoleStatus,
} from "./role.service.js";

// Routes
export { roleRouter } from "./role.routes.js";
