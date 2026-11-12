
import { ApiError } from "../utils/apiError.js";
import { env } from "../config/env.js";

function notFoundHandler(request, response, next) {
  next(
    new ApiError(
      404,
      `Route not found: ${request.method} ${request.originalUrl}`
    )
  );
}

function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";
  let errors = error.errors || [];

  // 1. Mongoose validation errors
  if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Database validation failed";

    errors = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  }

  // 2. MongoDB duplicate key errors
  else if (error.code === 11000) {
    statusCode = 409;
    message = "Duplicate value detected";

    errors = Object.keys(error.keyValue || {}).map((field) => ({
      field,
      message: `${field} already exists`,
    }));
  }

  // 3. Invalid MongoDB ObjectId
  else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID";

    errors = [
      {
        field: error.path,
        message: "The provided ID is invalid",
      },
    ];
  }

  // 4. Detailed terminal logging
  const errorLog = {
    timestamp: new Date().toISOString(),
    method: request.method,
    url: request.originalUrl,
    statusCode,
    errorName: error.name,
    message: error.message,
    errors,
    stack: error.stack,
  };

  // Log every error during development.
  // In production, log unexpected server errors.
  if (env.nodeEnv !== "production" || statusCode >= 500) {
    console.error("\n========== PROSCRIPT API ERROR ==========");
    console.error(JSON.stringify(errorLog, null, 2));
    console.error("=========================================\n");
  }

  // 5. Hide internal server details in production
  if (env.nodeEnv === "production" && statusCode >= 500) {
    message = "Internal server error";
    errors = [];
  }

  // 6. Send response to client
  return response.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

export { notFoundHandler, errorHandler };
