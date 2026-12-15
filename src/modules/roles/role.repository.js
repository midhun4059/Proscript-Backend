
import { Role } from "./role.schema.js";

// Find role by name
async function findRoleByName(roleName) {
  return Role.findOne({ roleName });
}

// Create a new role
async function createRole(roleData) {
  return Role.create(roleData);
}

// Find multiple roles by names
async function findRolesByNames(roleNames) {
  return Role.find({
    roleName: { $in: roleNames },
  });
}

// Create default roles if they don't exist.
// Existing role configurations are not overwritten.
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
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

// Find role by ID
async function findRoleById(roleId) {
  return Role.findById(roleId);
}

// Get all roles (optional filters/pagination)
async function findAllRoles({ search, isActive, skip = 0, limit } = {}) {
  const filter = {};

  if (typeof isActive === "boolean") {
    filter.isActive = isActive;
  }

  if (search?.trim()) {
    const regex = { $regex: search.trim(), $options: "i" };
    filter.$or = [{ roleName: regex }, { description: regex }];
  }

  let query = Role.find(filter)
    .populate("defaultPageModuleId", "moduleName moduleUrl")
    .sort({ createdAt: 1 });

  if (typeof skip === "number" && skip > 0) {
    query = query.skip(skip);
  }

  if (typeof limit === "number" && limit > 0) {
    query = query.limit(limit);
  }

  return query;
}

function countRoles(filter = {}) {
  return Role.countDocuments(filter);
}

// Update role
async function updateRole(roleId, updateData) {
  return Role.findByIdAndUpdate(
    roleId,
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    }
  ).populate("defaultPageModuleId", "moduleName moduleUrl");
}

// Update role status
async function updateRoleStatus(roleId, isActive) {
  return Role.findByIdAndUpdate(
    roleId,
    {
      $set: { isActive },
    },
    {
      new: true,
      runValidators: true,
    }
  );
}

export {
  findRoleByName,
  createRole,
  findRolesByNames,
  upsertDefaultRole,
  findRoleById,
  findAllRoles,
  countRoles,
  updateRole,
  updateRoleStatus,
};
