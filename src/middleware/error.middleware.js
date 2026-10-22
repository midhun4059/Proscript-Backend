import { ApiError } from "../utils/apiError.js";

function notFoundHandler(request, response, next) {
  next(new ApiError(404, "Route not found"));
}

function errorHandler(error, request, response, next) {
  const statusCode = error.statusCode || 500;
  const message = error.message || "Internal server error";
  const errors = error.errors || [];

  if (error.name === "ValidationError") {
    return response.status(400).json({
      success: false,
      message: "Validation failed",
      errors: Object.values(error.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
    });
  }

  if (error.code === 11000) {
    return response.status(409).json({
      success: false,
      message: "Duplicate value detected",
      errors: Object.keys(error.keyValue || {}).map((field) => ({
        field,
        message: `${field} already exists`,
      })),
    });
  }

  return response.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

export { notFoundHandler, errorHandler };
