import { validationResult } from "express-validator";
import { ApiError } from "../utils/apiError.js";

function validateRequest(request, response, next) {
  const result = validationResult(request);

  if (result.isEmpty()) {
    return next();
  }

  return next(
    new ApiError(
      400,
      "Validation failed",
      result.array().map((error) => ({
        field: error.path,
        message: error.msg,
      })),
    ),
  );
}

export { validateRequest };
