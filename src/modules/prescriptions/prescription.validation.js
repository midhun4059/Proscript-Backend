import { body, param, query } from "express-validator";

import { prescriptionStatuses } from "./prescription.schema.js";

const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const PATIENT_PUBLIC_ID_PATTERN =
  /^pat_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PRESCRIPTION_PUBLIC_ID_PATTERN =
  /^prs_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?$/;

const STRING_ARRAY_FIELDS = [
  "symptoms",
  "notes",
  "diagnosis",
  "investigations",
  "radiology",
  "consultations",
  "generalAdvice",
];

const MAX_STRING_ARRAY_ITEMS = 50;
const MAX_STRING_LENGTH = 500;
const MAX_MEDICINE_ITEMS = 100;
const MAX_DOSE_LENGTH = 100;
const MAX_FREQUENCY_LENGTH = 200;
const MAX_REMARKS_LENGTH = 500;
const MAX_DURATION_DAYS = 3650;

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isValidCalendarDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isDateOnlyValue(value) {
  if (typeof value !== "string") return false;

  const trimmed = value.trim();
  const match = DATE_ONLY_PATTERN.exec(trimmed);

  if (!match) return false;

  return isValidCalendarDate(
    Number(match[1]),
    Number(match[2]),
    Number(match[3])
  );
}

function isDateOrDateTimeValue(value) {
  if (typeof value !== "string") return false;

  const trimmed = value.trim();

  if (DATE_ONLY_PATTERN.test(trimmed)) {
    return isDateOnlyValue(trimmed);
  }

  const match = ISO_DATETIME_PATTERN.exec(trimmed);

  if (!match) return false;

  if (
    !isValidCalendarDate(
      Number(match[1]),
      Number(match[2]),
      Number(match[3])
    )
  ) {
    return false;
  }

  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);

  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }

  // Validate numeric timezone offset if present.
  const offsetMatch = /([+-])(\d{2}):?(\d{2})$/.exec(trimmed);

  if (offsetMatch) {
    const offsetHour = Number(offsetMatch[2]);
    const offsetMinute = Number(offsetMatch[3]);

    if (offsetHour > 23 || offsetMinute > 59) {
      return false;
    }
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const candidate = hasTimezone
    ? trimmed
    : `${trimmed}+05:30`;

  return !Number.isNaN(new Date(candidate).getTime());
}

function dateOnlyInput(fieldName) {
  return (value) => {
    if (!isDateOnlyValue(value)) {
      throw new Error(
        `${fieldName} must be a valid date in YYYY-MM-DD format`
      );
    }

    return true;
  };
}

function dateOrDateTimeInput(fieldName) {
  return (value) => {
    if (!isDateOrDateTimeValue(value)) {
      throw new Error(
        `${fieldName} must be a valid date or ISO 8601 date-time`
      );
    }

    return true;
  };
}

function prescriptionIdInput(value) {
  if (
    typeof value !== "string" ||
    (!PRESCRIPTION_PUBLIC_ID_PATTERN.test(value) &&
      !OBJECT_ID_PATTERN.test(value))
  ) {
    throw new Error("Invalid prescription ID");
  }

  return true;
}

function followUpDateInput(value) {
  if (!isDateOrDateTimeValue(value)) {
    throw new Error(
      "followUpDate must be a valid date (YYYY-MM-DD) or ISO 8601 date-time"
    );
  }

  return true;
}

function validateStringArrayItems(label) {
  return (values) => {
    if (!Array.isArray(values)) {
      throw new Error(`${label} must be an array of strings`);
    }

    if (values.length > MAX_STRING_ARRAY_ITEMS) {
      throw new Error(
        `${label} cannot contain more than ${MAX_STRING_ARRAY_ITEMS} items`
      );
    }

    values.forEach((value, index) => {
      if (typeof value !== "string") {
        throw new Error(`${label}[${index}] must be a string`);
      }

      const trimmed = value.trim();

      if (!trimmed) {
        throw new Error(`${label}[${index}] cannot be empty`);
      }

      if (trimmed.length > MAX_STRING_LENGTH) {
        throw new Error(
          `${label}[${index}] cannot exceed ${MAX_STRING_LENGTH} characters`
        );
      }
    });

    return true;
  };
}

function stringArrayValidation(field, label) {
  return [
    body(field)
      .optional()
      .custom(validateStringArrayItems(label)),

    body(`${field}.*`)
      .if(body(field).exists())
      .isString()
      .withMessage(`${label} entries must be strings`)
      .trim()
      .notEmpty()
      .withMessage(`${label} entries cannot be empty`)
      .isLength({ max: MAX_STRING_LENGTH })
      .withMessage(
        `${label} entries cannot exceed ${MAX_STRING_LENGTH} characters`
      ),
  ];
}

function validateMedicineItemsShape(
  label,
  { allowId, requireComplete }
) {
  return (items) => {
    if (!Array.isArray(items)) {
      throw new Error(`${label} must be an array`);
    }

    if (items.length > MAX_MEDICINE_ITEMS) {
      throw new Error(
        `${label} cannot contain more than ${MAX_MEDICINE_ITEMS} items`
      );
    }

    const allowedKeys = allowId
      ? ["_id", "medicineId", "dose", "frequency", "durationDays", "remarks"]
      : ["medicineId", "dose", "frequency", "durationDays", "remarks"];

    items.forEach((item, index) => {
      if (!isPlainObject(item)) {
        throw new Error(
          `${label} item at index ${index} must be an object`
        );
      }

      const unknownKeys = Object.keys(item).filter(
        (key) => !allowedKeys.includes(key)
      );

      if (unknownKeys.length > 0) {
        throw new Error(
          `${label} item at index ${index} contains unknown field(s): ${unknownKeys.join(", ")}`
        );
      }

      const hasId =
        allowId &&
        Object.prototype.hasOwnProperty.call(item, "_id");

      if (hasId) {
        if (
          typeof item._id !== "string" ||
          !OBJECT_ID_PATTERN.test(item._id)
        ) {
          throw new Error(
            `${label} item at index ${index} has an invalid _id`
          );
        }
      }

      // New items always require complete data. Existing items in a PATCH
      // may be partially updated by _id; completeness is resolved in service.
      if (requireComplete || !hasId) {
        if (
          typeof item.medicineId !== "string" ||
          !OBJECT_ID_PATTERN.test(item.medicineId)
        ) {
          throw new Error(
            `${label} item at index ${index} requires a valid medicineId`
          );
        }

        if (
          typeof item.frequency !== "string" ||
          !item.frequency.trim()
        ) {
          throw new Error(
            `${label} item at index ${index} requires frequency`
          );
        }

        if (
          typeof item.dose !== "string" ||
          !item.dose.trim()
        ) {
          throw new Error(
            `${label} item at index ${index} requires dose`
          );
        }

        if (item.dose.trim().length > MAX_DOSE_LENGTH) {
          throw new Error(
            `${label} item at index ${index} dose cannot exceed ${MAX_DOSE_LENGTH} characters`
          );
        }

        if (
          item.durationDays === undefined ||
          item.durationDays === null
        ) {
          throw new Error(
            `${label} item at index ${index} requires durationDays`
          );
        }
      }
    });

    return true;
  };
}

function medicineItemValidation(
  field,
  label,
  { isUpdate = false } = {}
) {
  const chains = [
    body(field)
      .optional()
      .custom(
        validateMedicineItemsShape(label, {
          allowId: isUpdate,
          requireComplete: !isUpdate,
        })
      ),
  ];

  const medicineIdChain = body(`${field}.*.medicineId`).if(
    body(field).exists()
  );

  if (isUpdate) {
    medicineIdChain.optional();
  }

  chains.push(
    medicineIdChain
      .isMongoId()
      .withMessage(
        `${label} items must have a valid medicineId`
      )
  );

  if (isUpdate) {
    chains.push(
      body(`${field}.*._id`)
        .optional()
        .isMongoId()
        .withMessage(`${label} items have an invalid _id`)
    );
  }

  const doseChain = body(`${field}.*.dose`).if(
    body(field).exists()
  );

  if (isUpdate) {
    doseChain.optional();
  }

  chains.push(
    doseChain
      .isString()
      .withMessage(`${label} dose must be a string`)
      .trim()
      .notEmpty()
      .withMessage(`${label} dose is required`)
      .isLength({ max: MAX_DOSE_LENGTH })
      .withMessage(
        `${label} dose cannot exceed ${MAX_DOSE_LENGTH} characters`
      )
  );

  const frequencyChain = body(`${field}.*.frequency`).if(
    body(field).exists()
  );

  if (isUpdate) {
    frequencyChain.optional();
  }

  chains.push(
    frequencyChain
      .isString()
      .withMessage(`${label} frequency must be a string`)
      .trim()
      .notEmpty()
      .withMessage(`${label} frequency is required`)
      .isLength({ max: MAX_FREQUENCY_LENGTH })
      .withMessage(
        `${label} frequency cannot exceed ${MAX_FREQUENCY_LENGTH} characters`
      )
  );

  const durationChain = body(`${field}.*.durationDays`).if(
    body(field).exists()
  );

  if (isUpdate) {
    durationChain.optional();
  }

  chains.push(
    durationChain
      .exists()
      .withMessage(`${label} durationDays is required`)
      .bail()
      .isInt({ min: 1, max: MAX_DURATION_DAYS })
      .withMessage(
        `${label} durationDays must be an integer between 1 and ${MAX_DURATION_DAYS}`
      )
      .toInt()
  );

  chains.push(
    body(`${field}.*.remarks`)
      .if(body(field).exists())
      .optional({ nullable: true })
      .isString()
      .withMessage(`${label} remarks must be a string`)
      .trim()
      .isLength({ max: MAX_REMARKS_LENGTH })
      .withMessage(
        `${label} remarks cannot exceed ${MAX_REMARKS_LENGTH} characters`
      )
  );

  return chains;
}

function buildStringArrayValidation() {
  const labels = {
    symptoms: "Symptoms",
    notes: "Notes",
    diagnosis: "Diagnosis",
    investigations: "Investigations",
    radiology: "Radiology",
    consultations: "Consultations",
    generalAdvice: "General advice",
  };

  return STRING_ARRAY_FIELDS.flatMap((field) =>
    stringArrayValidation(field, labels[field] || field)
  );
}

const createPrescriptionValidation = [
  body("patientId")
    .isMongoId()
    .withMessage("Valid patient ID is required"),

  body("doctorId")
    .isMongoId()
    .withMessage("Valid doctor ID is required"),

  body("appointmentId")
    .isMongoId()
    .withMessage("Valid appointment ID is required"),

  body("prescriptionStatus")
    .optional()
    .isIn(prescriptionStatuses)
    .withMessage("Invalid prescription status"),

  body("followUpDate")
    .optional({ nullable: true })
    .custom(followUpDateInput),

  ...buildStringArrayValidation(),

  ...medicineItemValidation("medications", "Medication"),
  ...medicineItemValidation("supplements", "Supplement"),
];

// PRESCRIPTION ID (opaque publicId; Mongo _id also accepted for backward compat)
const prescriptionIdValidation = [
  param("id")
    .isString()
    .withMessage("Invalid prescription ID")
    .bail()
    .trim()
    .custom(prescriptionIdInput),
];

// PATIENT ID for prescription history (opaque patient publicId or legacy _id)
const prescriptionHistoryValidation = [
  param("patientId")
    .isString()
    .withMessage("Invalid patient ID")
    .bail()
    .trim()
    .custom((value) => {
      if (
        !PATIENT_PUBLIC_ID_PATTERN.test(value) &&
        !OBJECT_ID_PATTERN.test(value)
      ) {
        throw new Error("Invalid patient ID");
      }

      return true;
    }),
];

const updatePrescriptionValidation = [
  ...prescriptionIdValidation,

  body("patientId")
    .optional()
    .isMongoId()
    .withMessage("Invalid patient ID"),

  body("doctorId")
    .optional()
    .isMongoId()
    .withMessage("Invalid doctor ID"),

  body("appointmentId")
    .optional()
    .isMongoId()
    .withMessage("Invalid appointment ID"),

  body("prescriptionStatus")
    .optional()
    .isIn(prescriptionStatuses)
    .withMessage("Invalid prescription status"),

  body("followUpDate")
    .optional({ nullable: true })
    .custom(followUpDateInput),

  ...buildStringArrayValidation(),

  ...medicineItemValidation("medications", "Medication", {
    isUpdate: true,
  }),
  ...medicineItemValidation("supplements", "Supplement", {
    isUpdate: true,
  }),

  body().custom((value) => {
    if (
      !value ||
      typeof value !== "object" ||
      Object.keys(value).length === 0
    ) {
      throw new Error("Please provide at least one field to update");
    }

    return true;
  }),
];

const deletePrescriptionValidation = prescriptionIdValidation;

const getAllPrescriptionsValidation = [
  query("page")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Page must be a positive integer")
    .toInt(),

  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100")
    .toInt(),

  query("patientId")
    .optional()
    .isMongoId()
    .withMessage("Invalid patient ID"),

  query("doctorId")
    .optional()
    .isMongoId()
    .withMessage("Invalid doctor ID"),

  query("appointmentId")
    .optional()
    .isMongoId()
    .withMessage("Invalid appointment ID"),

  query("prescriptionStatus")
    .optional()
    .isIn(prescriptionStatuses)
    .withMessage("Invalid prescription status"),

  query("followUpDate")
    .optional()
    .custom(dateOnlyInput("followUpDate")),

  query("createdDate")
    .optional()
    .custom(dateOnlyInput("createdDate")),

  query("createdFrom")
    .optional()
    .custom(dateOrDateTimeInput("createdFrom")),

  query("createdTo")
    .optional()
    .custom(dateOrDateTimeInput("createdTo")),

  query("sortBy")
    .optional()
    .isIn(["createdAt", "updatedAt", "prescriptionStatus"])
    .withMessage("Invalid sortBy field"),

  query("sortOrder")
    .optional()
    .isIn(["asc", "desc"])
    .withMessage("sortOrder must be asc or desc"),

  query("search")
    .optional()
    .isString()
    .withMessage("Search must be a string")
    .trim()
    .isLength({ max: 100 })
    .withMessage("Search cannot exceed 100 characters"),
];

export {
  createPrescriptionValidation,
  updatePrescriptionValidation,
  prescriptionIdValidation,
  deletePrescriptionValidation,
  getAllPrescriptionsValidation,
  prescriptionHistoryValidation,
};
