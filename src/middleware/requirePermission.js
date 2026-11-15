import mongoose from "mongoose";

import "../modules/menu/schemas/module.schema.js";
import "../modules/menu/schemas/component.schema.js";

import { RolePermission } from "../modules/permissions/schemas/rolePermission.schema.js";
import { ApiError } from "../utils/apiError.js";

const Module = mongoose.model("Module");
const Component = mongoose.model("Component");

function requirePermission(moduleKey, componentKey) {
  return async function permissionMiddleware(
    request,
    response,
    next
  ) {
    try {
      const { roleId, roleName } = request.user || {};

      if (!roleId) {
        throw new ApiError(401, "Authentication required");
      }

      // Super Admin has unrestricted access
      if (roleName === "Super Admin") {
        return next();
      }

      // Find active module
      const module = await Module.findOne({
        moduleKey,
        isActive: true,
      })
        .select("_id")
        .lean();

      if (!module) {
        throw new ApiError(403, "Module is unavailable");
      }

      // Find component belonging to that module
      const component = await Component.findOne({
        moduleId: module._id,
        componentKey,
      })
        .select("_id")
        .lean();

      if (!component) {
        throw new ApiError(403, "Component is unavailable");
      }

      // Check role permission
      const permission = await RolePermission.findOne({
        roleId,
        moduleId: module._id,
        componentId: component._id,
        isEnabled: true,
      }).lean();

      if (!permission) {
        throw new ApiError(
          403,
          "You do not have permission to perform this action"
        );
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export { requirePermission };