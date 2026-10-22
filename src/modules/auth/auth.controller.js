import { login, refreshToken, logout } from "./auth.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

function attachRefreshCookie(response, token) {
  response.cookie("refreshToken", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(response) {
  response.clearCookie("refreshToken");
}

async function loginController(request, response, next) {


 const result = await login(request.body);
  attachRefreshCookie(response, result.refreshToken);

  return sendSuccess(response, "Login successful", result, HTTP_STATUS.OK);
 

}

async function refreshTokenController(request, response, next) {
  const refreshTokenValue =
    request.body.refreshToken || request.cookies?.refreshToken;
  const result = await refreshToken({ refreshToken: refreshTokenValue });
  attachRefreshCookie(response, result.refreshToken);

  return sendSuccess(
    response,
    "Token refreshed successfully",
    result,
    HTTP_STATUS.OK,
  );
}

async function logoutController(request, response, next) {
  const refreshTokenValue =
    request.body.refreshToken || request.cookies?.refreshToken;
  await logout({ refreshToken: refreshTokenValue });
  clearAuthCookie(response);

  return sendSuccess(response, "Logout successful", {}, HTTP_STATUS.OK);
}

export { loginController, refreshTokenController, logoutController };
