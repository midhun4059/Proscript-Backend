function asyncHandler(fn) {
  return function asyncMiddleware(request, response, next) {
    Promise.resolve()
      .then(() => fn(request, response, next))
      .catch(next);
  };
}

export { asyncHandler };
//async handler is changed becasue we dont want to use this function if i am using express 5 but i am using 4.2 version .Express 5 can handle rejected promises from asynchronous controllers automatically, whereas Express 4 requires your asyncHandler wrapper.so i have nt installed 5 instead i have updated the async handler function.