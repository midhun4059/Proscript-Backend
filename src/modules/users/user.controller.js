
import {
  createInitialAdmin,
  createUser,
} from "./user.service.js";

import { sendSuccess } from "../../utils/apiResponse.js";
import { HTTP_STATUS } from "../../constants/httpStatus.js";

async function createInitialAdminController(request, response) {
  const user = await createInitialAdmin({
    ...request.body,
    bootstrapSecret: request.headers["x-bootstrap-secret"],
  });

  return sendSuccess(
    response,
    "Initial administrator created successfully",
    user,
    HTTP_STATUS.CREATED
  );
}

async function createUserController(request, response) {
  const user = await createUser(request.body);

  return sendSuccess(
    response,
    "User created successfully",
    user,
    HTTP_STATUS.CREATED
  );
}

export {
  createInitialAdminController,
  createUserController,
};
