function sendSuccess(response, message, data, statusCode = 200) {
  return response.status(statusCode).json({
    success: true,
    message,
    data,
  });
}
//sendError function is not used anywhere we can remove it if we want to clean up the code.

function sendError(response, message, errors = [], statusCode = 400) {
  return response.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

export { sendSuccess, sendError };
