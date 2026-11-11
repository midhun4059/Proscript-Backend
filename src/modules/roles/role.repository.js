
import { Role } from "./role.schema.js";

async function findRoleByName(roleName) {
  return Role.findOne({ roleName });
}

async function createRole(roleData) {
  return Role.create(roleData);
}

async function findRolesByNames(roleNames) {
  return Role.find({
    roleName: { $in: roleNames },
  });
}

async function upsertDefaultRole(roleName) {
  return Role.findOneAndUpdate(
    { roleName },
    {
      $setOnInsert: {
        roleName,
        description: `Default ${roleName} role`,
        isSystem: true,
        isActive: true,
        defaultPageModuleId: null,
      },
    },
    {
      upsert: true,
      new: true,
    }
  );
}


async function findRoleById(roleId) {
  return Role.findById(roleId);
}

export {
  findRoleByName,
  createRole,
  findRolesByNames,
  upsertDefaultRole,
  findRoleById,
};
