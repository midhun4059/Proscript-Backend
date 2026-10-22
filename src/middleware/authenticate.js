import { ApiError } from "../utils/apiError.js";
import { verifyAccessToken } from "../utils/jwt.js";

function extractAccessToken(request) {
  const authorizationHeader = request.headers.authorization;
  if (authorizationHeader && authorizationHeader.startsWith("Bearer ")) {
    return authorizationHeader.slice(7);
  }

  return request.cookies?.accessToken || null;
}

function authenticate(request, response, next) {
  const accessToken = extractAccessToken(request);

  if (!accessToken) {
    return next(new ApiError(401, "Access token is required"));
  }

  try {
    request.user = verifyAccessToken(accessToken);
    return next();
  } catch (error) {
    return next(new ApiError(401, "Invalid or expired access token"));
  }
}

export { authenticate };
