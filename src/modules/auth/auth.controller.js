
import { login, refreshToken, logout } from "./auth.service.js";
import {
  getRolePermissions,
  toNavigationPermissions,
} from "../permissions/permission.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

function attachRefreshCookie(response, token) {
  response.cookie("refreshToken", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(response) {
  response.clearCookie("refreshToken", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
}


const loginController = asyncHandler(async (request, response) => {
  const result = await login(request.body);

  // Store refresh token in the HttpOnly cookie.
  attachRefreshCookie(response, result.refreshToken);

  // Send only safe authentication data to React.
  return sendSuccess(
    response,
    "Login successful",
    {
      user: result.user,
      accessToken: result.accessToken,
    },
    HTTP_STATUS.OK
  );
});


const refreshTokenController = asyncHandler(async (request, response) => {
  const refreshTokenValue = request.cookies?.refreshToken;

  const result = await refreshToken({
    refreshToken: refreshTokenValue,
  });
 
 // Replace the old cookie with the newly rotated refresh token.
  attachRefreshCookie(response, result.refreshToken);

  // Send only safe data to React.
  return sendSuccess(
    response,
    "Token refreshed successfully",
    {
      user: result.user,
      accessToken: result.accessToken,
    },
    HTTP_STATUS.OK);
});

const logoutController = asyncHandler(async (request, response) => {
  // Read the refresh token exclusively from the cookie.
  const refreshTokenValue = request.cookies?.refreshToken;

  await logout({ refreshToken: refreshTokenValue });

  clearAuthCookie(response);

  return sendSuccess(
    response,
    "Logout successful",
    {},
    HTTP_STATUS.OK,
  );
});

const mePermissionsController = asyncHandler(async (request, response) => {
  // The access token identifies the user; permissions are resolved from the
  // role attached to that token.
  const permissions = await getRolePermissions(request.user.roleId);

  // Send the lean navigation shape; the full component records are only
  // exposed through the Super Admin permission-management routes.
  const data = toNavigationPermissions(permissions);

  return sendSuccess(
    response,
    "Permissions fetched successfully",
    data,
    HTTP_STATUS.OK,
  );
});

export {
  loginController,
  refreshTokenController,
  logoutController,
  mePermissionsController,
};
