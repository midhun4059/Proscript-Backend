import { Role } from "./role.schema.js";

async function findRoleByName(roleName) {
  return Role.findOne({ roleName });
}

async function createRole(roleData) {
  return Role.create(roleData);
}

async function findRolesByNames(roleNames) {
  return Role.find({ roleName: { $in: roleNames } });
}

export { findRoleByName, createRole, findRolesByNames };
