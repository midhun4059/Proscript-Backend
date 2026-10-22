function asyncHandler(fn) {
  return function asyncMiddleware(request, response, next) {
    Promise.resolve(fn(request, response, next)).catch(next);
  };
}

export { asyncHandler };
