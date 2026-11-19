
import { ApiError } from "../utils/apiError.js";

export function rejectUnknownFields(allowedFields) {
  return (request, response, next) => {
    const body = request.body ?? {};

    const unknownFields = Object.keys(body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
      return next(
        new ApiError(
          400,
          `Unknown field(s): ${unknownFields.join(", ")}. Please check the field names.`
        )
      );
    }

    next();
  };
}
