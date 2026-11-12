
import {
  createMenuWithComponents,
  getAllMenus,
  getMenuById,
  updateMenuWithComponents,
  updateMenuStatus,
} from "./menu.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

// Create menu with components
async function createMenuController(request, response) {
  const menu = await createMenuWithComponents(request.body);

  return sendSuccess(
    response,
    "Menu created successfully",
    menu,
    HTTP_STATUS.CREATED
  );
}

// Get all menus with components
async function getAllMenusController(request, response) {
  const menus = await getAllMenus();

  return sendSuccess(
    response,
    "Menus retrieved successfully",
    menus,
    HTTP_STATUS.OK
  );
}

// Get one menu with components
async function getMenuByIdController(request, response) {
  const menu = await getMenuById(request.params.id);

  return sendSuccess(
    response,
    "Menu retrieved successfully",
    menu,
    HTTP_STATUS.OK
  );
}

// Update menu and components
async function updateMenuController(request, response) {
  const menu = await updateMenuWithComponents(
    request.params.id,
    request.body
  );

  return sendSuccess(
    response,
    "Menu updated successfully",
    menu,
    HTTP_STATUS.OK
  );
}

// Activate / deactivate menu
async function updateMenuStatusController(request, response) {
  const menu = await updateMenuStatus(
    request.params.id,
    request.body.isActive
  );

  return sendSuccess(
    response,
    "Menu status updated successfully",
    menu,
    HTTP_STATUS.OK
  );
}

export {
  createMenuController,
  getAllMenusController,
  getMenuByIdController,
  updateMenuController,
  updateMenuStatusController,
};
