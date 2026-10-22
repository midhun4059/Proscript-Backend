function sendSuccess(response, message, data, statusCode = 200) {
  return response.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function sendError(response, message, errors = [], statusCode = 400) {
  return response.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

export { sendSuccess, sendError };
