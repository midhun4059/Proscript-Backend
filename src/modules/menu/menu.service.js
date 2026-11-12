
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

  const componentKeys = components.map((component) =>
    component.componentKey.trim().toLowerCase()
  );

  if (new Set(componentKeys).size !== componentKeys.length) {
    throw new ApiError(
      400,
      "Duplicate component keys are not allowed within a menu"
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
      const {
        components,
        ...menuDetails
      } = menuData;

      validateComponents(components);

      await validateParentMenu({
        menuType: menuDetails.menuType,
        parentModuleId: menuDetails.parentModuleId,
        session,
      });

      // Create menu
      const menu = await createMenu(
        menuDetails,
        session
      );

      // Create associated components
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

        await createComponents(
          componentDocuments,
          session
        );
      }

      result = await attachComponentsToMenu(menu.toObject(), session);
    });

    return result;
  } finally {
    await session.endSession();
  }
}

// ------------------------------
// GET ALL MENUS
// ------------------------------

async function getAllMenus() {
  const menus = await findAllMenus();

  const result = await Promise.all(
    menus.map((menu) => attachComponentsToMenu(menu))
  );

  return result;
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

      if (components !== undefined) {
        validateComponents(components);
      }

      // Update menu details
      const updatedMenu = await updateMenuRecord(
        menuId,
        menuDetails,
        session
      );

      // Update existing components or insert new ones
      if (components !== undefined && components.length > 0) {
        await upsertComponents(
          menuId,
          components.map((component) => ({
            ...component,
            componentKey: component.componentKey
              .trim()
              .toLowerCase(),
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

export {
  createMenuWithComponents,
  getAllMenus,
  getMenuById,
  updateMenuWithComponents,
  updateMenuStatus,
};
