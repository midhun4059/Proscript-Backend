import { ApiError } from "../utils/apiError.js";

function authorizeRoles(...allowedRoles) {
  return function authorizeRolesMiddleware(
    request,
    response,
    next
  ) {
    const currentRoleName = request.user?.roleName;

    if (!currentRoleName) {
      return next(
        new ApiError(403, "Access denied")
      );
    }

    if (!allowedRoles.includes(currentRoleName)) {
      return next(
        new ApiError(
          403,
          "You are not allowed to access this resource"
        )
      );
    }

    return next();
  };
}

export { authorizeRoles };