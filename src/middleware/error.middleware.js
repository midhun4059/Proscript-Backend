import { ApiError } from "../utils/apiError.js";
import { env } from "../config/env.js";

function notFoundHandler(request, response, next) {
  next(new ApiError(404, "Route not found"));
}

function errorHandler(error, request, response, next) {
  // If response has already started, let Express handle the error.
  if (response.headersSent) {
    return next(error);
  }

  const statusCode = error.statusCode || 500;

  // 1. Mongoose validation errors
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

  // 2. MongoDB duplicate key errors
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

  // 3. Invalid MongoDB ObjectId
  if (error.name === "CastError") {
    return response.status(400).json({
      success: false,
      message: "Invalid resource ID",
      errors: [
        {
          field: error.path,
          message: "The provided ID is invalid",
        },
      ],
    });
  }

  // 4. Log unexpected server errors internally
  if (statusCode >= 500) {
    console.error("Internal server error:", error);
  }

  // 5. Hide unexpected internal errors in production
  const message =
    env.nodeEnv === "production" && statusCode >= 500
      ? "Internal server error"
      : error.message || "Internal server error";

  return response.status(statusCode).json({
    success: false,
    message,
    errors: error.errors || [],
  });
}

export { notFoundHandler, errorHandler };
