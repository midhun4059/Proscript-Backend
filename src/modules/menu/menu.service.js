
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  createMenu,
  findAllMenus,
  findMenuById,
  updateMenu as updateMenuRecord,
  updateMenuStatus as updateMenuStatusRecord,
  findChildMenus,
  createComponents,
  findComponentsByMenuId,
  upsertComponents,
  findComponentsByIds,
  findComponentPermissionImpact,
  deleteComponentPermissions,
   deleteComponentById ,
  findComponentsByOrders,
  findMenuByOrder,
  countMenus,
} from "./menu.repository.js";

// ------------------------------
// HELPER FUNCTIONS
// ------------------------------

// Validate primary/secondary menu relationship
async function validateParentMenu({
  menuType,
  parentModuleId,
  currentMenuId = null,
  session,
}) {
  // Primary menus must not have a parent
  if (menuType === "primary" && parentModuleId) {
    throw new ApiError(
      400,
      "Primary menus cannot have a parent menu"
    );
  }

  // Secondary menus must have a parent
  if (menuType === "secondary" && !parentModuleId) {
    throw new ApiError(
      400,
      "Secondary menus must have a parent menu"
    );
  }

  if (!parentModuleId) {
    return;
  }

  // Prevent menu from being its own parent
  if (
    currentMenuId &&
    parentModuleId.toString() === currentMenuId.toString()
  ) {
    throw new ApiError(400, "A menu cannot be its own parent");
  }

  const parentMenu = await findMenuById(parentModuleId, session);

  if (!parentMenu) {
    throw new ApiError(404, "Parent menu not found");
  }

  if (!parentMenu.isActive) {
    throw new ApiError(400, "Parent menu is inactive");
  }

  // Prevent circular hierarchy
  if (currentMenuId) {
    let currentParent = parentMenu;

    while (currentParent) {
      if (currentParent._id.toString() === currentMenuId.toString()) {
        throw new ApiError(
          400,
          "Circular menu hierarchy is not allowed"
        );
      }

      if (!currentParent.parentModuleId) {
        break;
      }

      currentParent = await findMenuById(
        currentParent.parentModuleId,
        session
      );
    }
  }
}

// Validate component data
function validateComponents(components) {
  if (!Array.isArray(components)) {
    throw new ApiError(400, "Components must be an array");
  }

  // Duplicate component keys
  const componentKeys = components.map((component) =>
    component.componentKey.trim().toLowerCase()
  );

  if (new Set(componentKeys).size !== componentKeys.length) {
    throw new ApiError(
      400,
      "Duplicate component keys are not allowed within a menu"
    );
  }

  // Duplicate component orders
  const componentOrders = components.map(
    (component) => Number(component.componentOrder)
  );

  if (new Set(componentOrders).size !== componentOrders.length) {
    throw new ApiError(
      400,
      "Duplicate component orders are not allowed within a menu"
    );
  }
}

// --------------------------------------------------
// VALIDATE MENU ORDER
// --------------------------------------------------

async function validateMenuOrder({
  parentModuleId,
  moduleOrder,
  currentMenuId = null,
  session,
}) {
  const existingMenu = await findMenuByOrder(
    parentModuleId,
    moduleOrder,
    currentMenuId,
    session
  );

  if (existingMenu) {
    throw new ApiError(
      409,
      `Menu order ${moduleOrder} is already assigned to another menu under this parent`
    );
  }
}

// --------------------------------------------------
// VALIDATE COMPONENT ORDER
// --------------------------------------------------

async function validateComponentOrders(
  moduleId,
  components,
  session
) {
  if (!components || components.length === 0) {
    return;
  }

  const orders = components.map(
    (component) => Number(component.componentOrder)
  );

  // Check duplicates inside the incoming request.
  if (new Set(orders).size !== orders.length) {
    throw new ApiError(
      400,
      "Duplicate component orders are not allowed within a menu"
    );
  }

  // Existing components included in this request are being updated.
  // Exclude them from the database conflict check.
  const existingComponentIds = components
    .filter((component) => component._id)
    .map((component) => component._id);

  const existingComponents = await findComponentsByOrders(
    moduleId,
    orders,
    existingComponentIds,
    session
  );

  if (existingComponents.length > 0) {
    const duplicateOrders = [
      ...new Set(
        existingComponents.map(
          (component) => component.componentOrder
        )
      ),
    ];

    throw new ApiError(
      409,
      `Component order already exists: ${duplicateOrders.join(", ")}`
    );
  }
}

// Attach components to menus
async function attachComponentsToMenu(menu, session) {
  const components = await findComponentsByMenuId(
    menu._id,
    session
  );

  return {
    ...menu,
    components,
  };
}

// ------------------------------
// CREATE MENU
// ------------------------------

async function createMenuWithComponents(menuData) {
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const { components, ...menuDetails } = menuData;

      // 1. Validate component data
      validateComponents(components);

      // 2. Validate parent menu
      await validateParentMenu({
        menuType: menuDetails.menuType,
        parentModuleId: menuDetails.parentModuleId,
        session,
      });

      // 3. Validate menu order
      await validateMenuOrder({
        parentModuleId: menuDetails.parentModuleId,
        moduleOrder: menuDetails.moduleOrder,
        session,
      });

      // 4. Create menu
      const menu = await createMenu(menuDetails, session);

      // 5. Create associated components ONCE
      if (components.length > 0) {
        const componentDocuments = components.map(
          (component) => ({
            ...component,
            componentKey: component.componentKey
              .trim()
              .toLowerCase(),
            moduleId: menu._id,
          })
        );

        // 6. Validate component orders
        await validateComponentOrders(
          menu._id,
          componentDocuments,
          session
        );

        // 7. Insert components ONCE
        await createComponents(
          componentDocuments,
          session
        );
      }

      // 8. Return menu with components
      result = await attachComponentsToMenu(
        menu.toObject(),
        session
      );
    });

    return result;
  } finally {
    await session.endSession();
  }
}

// ------------------------------
// GET ALL MENUS
// ------------------------------

async function getAllMenus(query = {}) {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const hasPagination = Number.isFinite(rawPage) || Number.isFinite(rawLimit);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 100) : undefined;
  const skip = limit ? (page - 1) * limit : 0;

  let isActive;
  if (query.isActive !== undefined) {
    if (query.isActive === "true") isActive = true;
    else if (query.isActive === "false") isActive = false;
  }

  const menuType =
    query.menuType === "primary" || query.menuType === "secondary"
      ? query.menuType
      : undefined;

  const search = typeof query.search === "string" ? query.search : undefined;

  const filters = { isActive, menuType, search, skip, limit };

  // Backward-compatible shape for existing callers (array).
  if (!hasPagination) {
    const menus = await findAllMenus(filters);
    return Promise.all(menus.map((menu) => attachComponentsToMenu(menu)));
  }

  const listFilter = {
    ...(typeof isActive === "boolean" ? { isActive } : {}),
    ...(menuType ? { menuType } : {}),
    ...(search?.trim()
      ? {
          $or: [
            { moduleName: { $regex: search.trim(), $options: "i" } },
            { moduleKey: { $regex: search.trim(), $options: "i" } },
            { moduleUrl: { $regex: search.trim(), $options: "i" } },
          ],
        }
      : {}),
  };

  const [menus, filteredTotalMenus, activeMenus, totalMenus, primaryMenus, secondaryMenus] =
    await Promise.all([
      findAllMenus(filters),
      countMenus(listFilter),
      countMenus({ isActive: true }),
      countMenus({}),
      countMenus({ menuType: "primary" }),
      countMenus({ menuType: "secondary" }),
    ]);

  const menusWithComponents = await Promise.all(
    menus.map((menu) => attachComponentsToMenu(menu)),
  );

  return {
    menus: menusWithComponents,
    pagination: {
      totalMenus: filteredTotalMenus,
      currentPage: page,
      totalPages: limit ? Math.max(Math.ceil(filteredTotalMenus / limit), 1) : 1,
      limit: limit ?? filteredTotalMenus,
    },
    summary: {
      totalMenus,
      activeMenus,
      inactiveMenus: Math.max(totalMenus - activeMenus, 0),
      primaryMenus,
      secondaryMenus,
    },
  };
}

// ------------------------------
// GET MENU BY ID
// ------------------------------

async function getMenuById(menuId) {
  const menu = await findMenuById(menuId);

  if (!menu) {
    throw new ApiError(404, "Menu not found");
  }

  return attachComponentsToMenu(menu);
}

// ------------------------------
// UPDATE MENU
// ------------------------------

async function updateMenuWithComponents(menuId, updateData) {
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const existingMenu = await findMenuById(
        menuId,
        session
      );

      if (!existingMenu) {
        throw new ApiError(404, "Menu not found");
      }

      const {
        components,
        ...menuDetails
      } = updateData;

      const finalMenuType =
        menuDetails.menuType ?? existingMenu.menuType;

      const finalParentModuleId =
        menuDetails.parentModuleId !== undefined
          ? menuDetails.parentModuleId
          : existingMenu.parentModuleId;

      await validateParentMenu({
        menuType: finalMenuType,
        parentModuleId: finalParentModuleId,
        currentMenuId: menuId,
        session,
      });

      const finalModuleOrder =
  menuDetails.moduleOrder ?? existingMenu.moduleOrder;

await validateMenuOrder({
  parentModuleId: finalParentModuleId,
  moduleOrder: finalModuleOrder,
  currentMenuId: menuId,
  session,
});

      if (components !== undefined) {
        validateComponents(components);
      }

      // Update menu details
      const updatedMenu = await updateMenuRecord(
        menuId,
        menuDetails,
        session
      );
      if (components !== undefined && components.length > 0) {
  const existingComponentIds = components
    .filter((component) => component._id)
    .map((component) => component._id);

  if (existingComponentIds.length > 0) {
    const existingComponents = await findComponentsByIds(
      menuId,
      existingComponentIds,
      session
    );

    if (existingComponents.length !== existingComponentIds.length) {
      throw new ApiError(
        400,
        "One or more component IDs are invalid or do not belong to this menu"
      );
    }
  }

  await validateComponentOrders(
  menuId,
  components,
  session
);

  await upsertComponents(
    menuId,
    components.map((component) => ({
      ...component,
      componentKey: component.componentKey.trim().toLowerCase(),
    })),
    session
  );
}

      result = await attachComponentsToMenu(
        updatedMenu,
        session
      );
    });

    return result;
  } finally {
    await session.endSession();
  }
}

// ------------------------------
// ACTIVATE / DEACTIVATE MENU
// ------------------------------

async function updateMenuStatus(menuId, isActive) {
  const menu = await findMenuById(menuId);

  if (!menu) {
    throw new ApiError(404, "Menu not found");
  }

  if (!isActive) {
    const childMenus = await findChildMenus(menuId);

    if (childMenus.some((child) => child.isActive)) {
      throw new ApiError(
        400,
        "Deactivate child menus before deactivating this menu"
      );
    }
  }

  return updateMenuStatusRecord(menuId, isActive);
}

  //  ------------------------------
  // GET COMPONENT DELETION IMPACT
  // ------------------------------

async function getComponentDeletionImpact(menuId, componentId) {
  if (
    !mongoose.isValidObjectId(menuId) ||
    !mongoose.isValidObjectId(componentId)
  ) {
    throw new ApiError(400, "Invalid menu or component ID");
  }

  const menu = await findMenuById(menuId);

  if (!menu) {
    throw new ApiError(404, "Menu not found");
  }

  const component = await findComponentsByIds(
    menuId,
    [componentId]
  );

  if (!component.length) {
    throw new ApiError(404, "Component not found in this menu");
  }

  const permissions = await findComponentPermissionImpact(componentId);

  const affectedRoles = permissions.map((permission) => ({
    roleId: permission.roleId?._id,
    roleName: permission.roleId?.roleName,
    isEnabled: permission.isEnabled,
  }));

  return {
    component: {
      componentId: component[0]._id,
      componentName: component[0].componentName,
      componentKey: component[0].componentKey,
    },
    affectedPermissionCount: permissions.length,
    affectedRoleCount: new Set(
      permissions.map((permission) =>
        permission.roleId?._id?.toString()
      ).filter(Boolean)
    ).size,
    affectedRoles,
  };
}

// this function will delete a component from a menu, and also delete all the role permissions associated with that component, and return the deleted component and the count of deleted permissions and affected roles

async function deleteMenuComponent(menuId, componentId) {
  if (
    !mongoose.isValidObjectId(menuId) ||
    !mongoose.isValidObjectId(componentId)
  ) {
    throw new ApiError(400, "Invalid menu or component ID");
  }

  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const menu = await findMenuById(menuId, session);

      if (!menu) {
        throw new ApiError(404, "Menu not found");
      }

      const component = await findComponentsByIds(
        menuId,
        [componentId],
        session
      );

      if (!component.length) {
        throw new ApiError(
          404,
          "Component not found in this menu"
        );
      }

      // Count and delete related permissions
      const permissions = await findComponentPermissionImpact(
        componentId,
        session
      );

      const permissionDeleteResult =
        await deleteComponentPermissions(componentId, session);

      // Delete the component
      const deletedComponent = await deleteComponentById(
        componentId,
        menuId,
        session
      );

      if (!deletedComponent) {
        throw new ApiError(404, "Component not found");
      }

      result = {
        deletedComponent: {
          componentId: deletedComponent._id,
          componentName: deletedComponent.componentName,
          componentKey: deletedComponent.componentKey,
        },
        deletedPermissionCount:
          permissionDeleteResult.deletedCount,
        affectedRoleCount: new Set(
          permissions.map((permission) =>
            permission.roleId?._id?.toString()
          ).filter(Boolean)
        ).size,
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
}

export {
  createMenuWithComponents,
  getAllMenus,
  getMenuById,
  getComponentDeletionImpact,
  deleteMenuComponent,
  updateMenuWithComponents,
  updateMenuStatus,
};
