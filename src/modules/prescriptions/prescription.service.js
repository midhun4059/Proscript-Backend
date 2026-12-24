import crypto from "node:crypto";
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import { prescriptionStatuses } from "./prescription.schema.js";
import { resolvePatientByIdentifier } from "../patient/patient.service.js";
import {
  deductPrescriptionStock,
  syncPrescriptionStock,
  restorePrescriptionStock,
} from "../stock/stock-deduction/stock-deduction.service.js";

import {
  createPrescription,
  findAllPrescriptions,
  countPrescriptions,
  findPrescriptionHistoryByPatientId,
  findPrescriptionById,
  findPrescriptionByPublicId,
  findPrescriptionDocumentById,
  findPrescriptionDocumentByPublicId,
  updatePrescriptionById as updatePrescriptionRecord,
  softDeletePrescription,
  findActivePatient,
  findActiveDoctor,
  findAppointmentForPrescription,
  findMedicinesByIds,
  findPatientIdsBySearch,
  findDoctorIdsBySearch,
} from "./prescription.repository.js";

import {
  createFollowUp,
  findActiveFollowUpDocumentByPrescriptionId,
  findActiveFollowUpByPrescriptionId,
  findActiveFollowUpsByPrescriptionIds,
  updateFollowUpById,
  softDeleteFollowUpById,
  softDeleteFollowUpsByPrescriptionId,
  findPrescriptionIdsByFollowUpDateRange,
} from "./followUp/followUp.repository.js";

const IST_OFFSET = "+05:30";
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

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

const FOLLOWUP_DUPLICATE_MESSAGE =
  "An active follow-up already exists for this prescription";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function createPrescriptionPublicId() {
  return `prs_${crypto.randomUUID()}`;
}

// Read the stock deduction snapshot stored on a prescription document.
function normalizeStoredStockDeductions(snapshot) {
  if (!Array.isArray(snapshot)) return [];

  return snapshot
    .map((entry) => {
      const stockItemId = entry?.stockItemId;
      const quantity = Number(entry?.quantity);

      if (
        !stockItemId ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        return null;
      }

      return {
        stockItemId: String(stockItemId),
        quantity,
      };
    })
    .filter(Boolean);
}

// Resolve a URL identifier: opaque publicId first, Mongo _id accepted for
// backward compatibility. Legacy records are backfilled with a publicId.
async function resolvePrescriptionByIdentifier(identifier) {
  const byPublicId = await findPrescriptionByPublicId(identifier);

  if (byPublicId) {
    return byPublicId;
  }

  if (!mongoose.isValidObjectId(identifier)) {
    return null;
  }

  const byMongoId = await findPrescriptionById(identifier);

  if (!byMongoId) {
    return null;
  }

  if (!byMongoId.publicId) {
    await updatePrescriptionRecord(byMongoId._id, {
      publicId: createPrescriptionPublicId(),
    });

    return findPrescriptionById(byMongoId._id);
  }

  return byMongoId;
}

// Resolve a URL identifier to the raw document used inside transactions.
async function resolvePrescriptionDocumentByIdentifier(
  identifier,
  session
) {
  const byPublicId = await findPrescriptionDocumentByPublicId(
    identifier,
    session
  );

  if (byPublicId) {
    return byPublicId;
  }

  if (!mongoose.isValidObjectId(identifier)) {
    return null;
  }

  return findPrescriptionDocumentById(identifier, session);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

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

// Parse a date-only string (IST midnight) or ISO date-time string.
// Date-times without a timezone are interpreted in IST, matching
// the appointment date/time convention used by the project.
function parseDateInput(value, fieldName) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(400, `Invalid ${fieldName}`);
  }

  const trimmed = value.trim();
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
  const isDateOnly = Boolean(dateOnlyMatch);

  if (isDateOnly) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);

    if (!isValidCalendarDate(year, month, day)) {
      throw new ApiError(400, `Invalid ${fieldName}`);
    }
  }

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);

  const candidate = isDateOnly
    ? `${trimmed}T00:00:00${IST_OFFSET}`
    : hasTimezone
      ? trimmed
      : `${trimmed}${IST_OFFSET}`;

  const date = new Date(candidate);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `Invalid ${fieldName}`);
  }

  return { date, isDateOnly };
}

function parseFollowUpDate(value) {
  if (value === undefined || value === null) {
    return null;
  }

  return parseDateInput(value, "followUpDate").date;
}

function getISTDayRange(dateString) {
  const { date: start } = parseDateInput(dateString, "date");
  const end = new Date(start.getTime() + DAY_IN_MS);

  return { start, end };
}

function normalizeStringArray(value, fieldName) {
  if (value === undefined) return [];

  if (!Array.isArray(value)) {
    throw new ApiError(400, `${fieldName} must be an array of strings`);
  }

  if (value.length > MAX_STRING_ARRAY_ITEMS) {
    throw new ApiError(
      400,
      `${fieldName} cannot contain more than ${MAX_STRING_ARRAY_ITEMS} items`
    );
  }

  return value.map((item, index) => {
    if (typeof item !== "string") {
      throw new ApiError(
        400,
        `${fieldName}[${index}] must be a string`
      );
    }

    const trimmed = item.trim();

    if (!trimmed) {
      throw new ApiError(
        400,
        `${fieldName}[${index}] cannot be empty`
      );
    }

    if (trimmed.length > MAX_STRING_LENGTH) {
      throw new ApiError(
        400,
        `${fieldName}[${index}] cannot exceed ${MAX_STRING_LENGTH} characters`
      );
    }

    return trimmed;
  });
}

function normalizeRemarks(value) {
  if (value === undefined || value === null) {
    return "";
  }

  if (typeof value !== "string") {
    throw new ApiError(400, "Medication remarks must be a string");
  }

  const trimmed = value.trim();

  if (trimmed.length > MAX_REMARKS_LENGTH) {
    throw new ApiError(
      400,
      `Medication remarks cannot exceed ${MAX_REMARKS_LENGTH} characters`
    );
  }

  return trimmed;
}

function normalizeEmbeddedItemFields(item, label) {
  if (!isPlainObject(item)) {
    throw new ApiError(400, `${label} item must be an object`);
  }

  if (!mongoose.isValidObjectId(item.medicineId)) {
    throw new ApiError(
      400,
      `${label} item requires a valid medicineId`
    );
  }

  if (typeof item.dose !== "string" || !item.dose.trim()) {
    throw new ApiError(400, `${label} item requires dose`);
  }

  const dose = item.dose.trim();

  if (dose.length > MAX_DOSE_LENGTH) {
    throw new ApiError(
      400,
      `${label} dose cannot exceed ${MAX_DOSE_LENGTH} characters`
    );
  }

  if (typeof item.frequency !== "string" || !item.frequency.trim()) {
    throw new ApiError(400, `${label} item requires frequency`);
  }

  const frequency = item.frequency.trim();

  if (frequency.length > MAX_FREQUENCY_LENGTH) {
    throw new ApiError(
      400,
      `${label} frequency cannot exceed ${MAX_FREQUENCY_LENGTH} characters`
    );
  }

  const durationDays = Number(item.durationDays);

  if (
    !Number.isInteger(durationDays) ||
    durationDays < 1 ||
    durationDays > MAX_DURATION_DAYS
  ) {
    throw new ApiError(
      400,
      `${label} durationDays must be an integer between 1 and ${MAX_DURATION_DAYS}`
    );
  }

  return {
    medicineId: new mongoose.Types.ObjectId(String(item.medicineId)),
    dose,
    frequency,
    durationDays,
    remarks: normalizeRemarks(item.remarks),
  };
}

// New embedded items get their own subdocument _id.
function normalizeNewEmbeddedItems(items, label) {
  if (items === undefined) return [];

  if (!Array.isArray(items)) {
    throw new ApiError(400, `${label} items must be an array`);
  }

  if (items.length > MAX_MEDICINE_ITEMS) {
    throw new ApiError(
      400,
      `${label} items cannot contain more than ${MAX_MEDICINE_ITEMS} entries`
    );
  }

  return items.map((item, index) => {
    const normalized = normalizeEmbeddedItemFields(item, label);

    return {
      _id: new mongoose.Types.ObjectId(),
      ...normalized,
    };
  });
}

// PATCH semantics for embedded items:
// - items with _id update the matching existing item (partial fields allowed)
// - items without _id are added as new items
// - existing items omitted from the submitted array are removed
function mergeEmbeddedItems(existingItems, incomingItems, label) {
  if (!Array.isArray(incomingItems)) {
    throw new ApiError(400, `${label} items must be an array`);
  }

  if (incomingItems.length > MAX_MEDICINE_ITEMS) {
    throw new ApiError(
      400,
      `${label} items cannot contain more than ${MAX_MEDICINE_ITEMS} entries`
    );
  }

  const existingById = new Map(
    (existingItems || []).map((item) => [String(item._id), item])
  );

  const seenIds = new Set();
  const mergedItems = [];

  incomingItems.forEach((item, index) => {
    if (!isPlainObject(item)) {
      throw new ApiError(
        400,
        `${label} item at index ${index} must be an object`
      );
    }

    const hasId = hasOwn(item, "_id");

    if (hasId) {
      if (!mongoose.isValidObjectId(item._id)) {
        throw new ApiError(
          400,
          `${label} item at index ${index} has an invalid _id`
        );
      }

      const id = String(item._id);

      if (seenIds.has(id)) {
        throw new ApiError(
          400,
          `Duplicate ${label.toLowerCase()} item ID: ${id}`
        );
      }

      seenIds.add(id);

      const existing = existingById.get(id);

      if (!existing) {
        throw new ApiError(
          404,
          `${label} item not found: ${id}`
        );
      }

      const normalized = normalizeEmbeddedItemFields(
        {
          medicineId:
            item.medicineId !== undefined
              ? item.medicineId
              : existing.medicineId,
          dose:
            item.dose !== undefined
              ? item.dose
              : existing.dose,
          frequency:
            item.frequency !== undefined
              ? item.frequency
              : existing.frequency,
          durationDays:
            item.durationDays !== undefined
              ? item.durationDays
              : existing.durationDays,
          remarks:
            item.remarks !== undefined
              ? item.remarks
              : existing.remarks,
        },
        label
      );

      mergedItems.push({
        _id: existing._id,
        ...normalized,
      });

      return;
    }

    const normalized = normalizeEmbeddedItemFields(item, label);

    mergedItems.push({
      _id: new mongoose.Types.ObjectId(),
      ...normalized,
    });
  });

  return mergedItems;
}

function createDefaultReminder() {
  return {
    status: "pending",
    channel: "whatsapp",
    sentAt: null,
    attempts: 0,
    processingAt: null,
    nextAttemptAt: null,
    lastError: null,
  };
}

// --------------------------------------------------
// RELATIONSHIP VALIDATION
// --------------------------------------------------

async function validatePatient(patientId, session) {
  const patient = await findActivePatient(patientId, session);

  if (!patient) {
    throw new ApiError(
      404,
      "Patient not found or patient is inactive"
    );
  }

  return patient;
}

async function validateDoctor(doctorId, session) {
  const doctor = await findActiveDoctor(doctorId, session);

  if (!doctor) {
    throw new ApiError(
      404,
      "Doctor not found or doctor profile is inactive"
    );
  }

  if (!doctor.userId || doctor.userId.isActive !== true) {
    throw new ApiError(400, "Doctor's user account is inactive");
  }

  return doctor;
}

async function validateAppointment(
  appointmentId,
  patientId,
  doctorId,
  session
) {
  const appointment = await findAppointmentForPrescription(
    appointmentId,
    session
  );

  if (!appointment) {
    throw new ApiError(404, "Appointment not found");
  }

  if (
    String(appointment.patientId) !== String(patientId) ||
    String(appointment.doctorId) !== String(doctorId)
  ) {
    throw new ApiError(
      400,
      "Appointment does not belong to the selected patient and doctor"
    );
  }

  return appointment;
}

// Validate all referenced medicines in one bulk query.
async function validateMedicineReferences(
  medications,
  supplements,
  session
) {
  const medicineIds = [
    ...medications.map((item) => String(item.medicineId)),
    ...supplements.map((item) => String(item.medicineId)),
  ];

  if (medicineIds.length === 0) return;

  const uniqueIds = [...new Set(medicineIds)];

  const medicines = await findMedicinesByIds(uniqueIds, session);
  const medicineMap = new Map(
    medicines.map((medicine) => [String(medicine._id), medicine])
  );

  const missingIds = uniqueIds.filter((id) => !medicineMap.has(id));

  if (missingIds.length > 0) {
    throw new ApiError(
      404,
      `Medicine not found: ${missingIds.join(", ")}`
    );
  }

  const inactiveIds = uniqueIds.filter(
    (id) => medicineMap.get(id).isActive !== true
  );

  if (inactiveIds.length > 0) {
    throw new ApiError(
      400,
      `Medicine is inactive: ${inactiveIds.join(", ")}`
    );
  }
}

// --------------------------------------------------
// FOLLOW-UP HELPERS
// --------------------------------------------------

async function createActiveFollowUp(
  {
    prescriptionId,
    patientId,
    doctorId,
    followUpDate,
    createdBy,
  },
  session
) {
  return createFollowUp(
    {
      prescriptionId,
      patientId,
      doctorId,
      followUpDate,
      followUpStatus: "pending",
      reminder: createDefaultReminder(),
      createdBy,
    },
    session
  );
}

// Keep active follow-up references aligned when the prescription's
// patient/doctor changes, without resetting reminder state.
async function syncActiveFollowUpOwners(
  activeFollowUp,
  patientId,
  doctorId,
  currentUserId,
  session
) {
  if (!activeFollowUp) return;

  const ownerChanged =
    String(activeFollowUp.patientId) !== String(patientId) ||
    String(activeFollowUp.doctorId) !== String(doctorId);

  if (!ownerChanged) return;

  await updateFollowUpById(
    activeFollowUp._id,
    {
      patientId,
      doctorId,
      updatedBy: currentUserId,
    },
    session
  );
}

// --------------------------------------------------
// CREATE PRESCRIPTION
// --------------------------------------------------

async function createNewPrescription(data, currentUserId) {
  const normalizedArrays = {};

  STRING_ARRAY_FIELDS.forEach((field) => {
    normalizedArrays[field] = normalizeStringArray(
      data[field],
      field
    );
  });

  const medications = normalizeNewEmbeddedItems(
    data.medications,
    "Medication"
  );

  const supplements = normalizeNewEmbeddedItems(
    data.supplements,
    "Supplement"
  );

  const prescriptionStatus = data.prescriptionStatus ?? "draft";

  if (!prescriptionStatuses.includes(prescriptionStatus)) {
    throw new ApiError(400, "Invalid prescription status");
  }

  const followUpDate = parseFollowUpDate(data.followUpDate);

  const session = await mongoose.startSession();

  let createdPrescriptionIdentifier;

  try {
    await session.withTransaction(async () => {
      await validatePatient(data.patientId, session);
      await validateDoctor(data.doctorId, session);
      await validateAppointment(
        data.appointmentId,
        data.patientId,
        data.doctorId,
        session
      );
      await validateMedicineReferences(
        medications,
        supplements,
        session
      );

      // Finalized prescriptions consume clinic medicine and linked consumable
      // stock immediately. Draft prescriptions do not deduct stock yet.
      const stockDeductions =
        prescriptionStatus === "finalized"
          ? await deductPrescriptionStock(
              [...medications, ...supplements],
              session
            )
          : [];

      const prescription = await createPrescription(
        {
          publicId: createPrescriptionPublicId(),
          patientId: data.patientId,
          doctorId: data.doctorId,
          appointmentId: data.appointmentId,
          ...normalizedArrays,
          medications,
          supplements,
          stockDeductions,
          prescriptionStatus,
          createdBy: currentUserId,
        },
        session
      );

      createdPrescriptionIdentifier =
        prescription.publicId || prescription._id;

      if (followUpDate) {
        await createActiveFollowUp(
          {
            prescriptionId: prescription._id,
            patientId: prescription.patientId,
            doctorId: prescription.doctorId,
            followUpDate,
            createdBy: currentUserId,
          },
          session
        );
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, FOLLOWUP_DUPLICATE_MESSAGE);
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return getPrescriptionById(createdPrescriptionIdentifier);
}

// --------------------------------------------------
// GET ALL PRESCRIPTIONS
// --------------------------------------------------

async function getAllPrescriptions(query = {}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(
    Math.max(Number(query.limit) || 10, 1),
    100
  );
  const skip = (page - 1) * limit;

  const filter = {
    isDeleted: { $ne: true },
  };

  if (query.patientId) {
    filter.patientId = query.patientId;
  }

  if (query.doctorId) {
    filter.doctorId = query.doctorId;
  }

  if (query.appointmentId) {
    filter.appointmentId = query.appointmentId;
  }

  if (query.prescriptionStatus) {
    if (!prescriptionStatuses.includes(query.prescriptionStatus)) {
      throw new ApiError(400, "Invalid prescription status");
    }

    filter.prescriptionStatus = query.prescriptionStatus;
  }

  // Filter prescriptions whose active follow-up falls on an IST date.
  if (query.followUpDate) {
    const { start, end } = getISTDayRange(query.followUpDate);

    const prescriptionIds =
      await findPrescriptionIdsByFollowUpDateRange(start, end);

    filter._id = { $in: prescriptionIds };
  }

  // Created date / range filters (IST day boundaries for date-only values).
  const createdAtFilter = {};

  if (query.createdDate) {
    const { start, end } = getISTDayRange(query.createdDate);

    createdAtFilter.$gte = start;
    createdAtFilter.$lt = end;
  }

  let fromDate;
  let toDate;
  let toDateIsDateOnly = false;

  if (query.createdFrom) {
    const parsed = parseDateInput(
      query.createdFrom,
      "createdFrom"
    );

    fromDate = parsed.date;
    createdAtFilter.$gte = parsed.date;
  }

  if (query.createdTo) {
    const parsed = parseDateInput(query.createdTo, "createdTo");

    toDate = parsed.date;
    toDateIsDateOnly = parsed.isDateOnly;

    if (parsed.isDateOnly) {
      createdAtFilter.$lt = new Date(
        parsed.date.getTime() + DAY_IN_MS
      );
    } else {
      createdAtFilter.$lte = parsed.date;
    }
  }

  if (fromDate && toDate) {
    const effectiveTo = toDateIsDateOnly
      ? new Date(toDate.getTime() + DAY_IN_MS)
      : toDate;

    if (fromDate.getTime() > effectiveTo.getTime()) {
      throw new ApiError(
        400,
        "createdFrom cannot be after createdTo"
      );
    }
  }

  if (Object.keys(createdAtFilter).length > 0) {
    filter.createdAt = createdAtFilter;
  }

  // Search across populated related names/codes and clinical text fields.
  if (query.search?.trim()) {
    const searchPattern = escapeRegex(query.search.trim());

    const [patientIds, doctorIds] = await Promise.all([
      findPatientIdsBySearch(searchPattern),
      findDoctorIdsBySearch(searchPattern),
    ]);

    const searchConditions = [];

    if (patientIds.length > 0) {
      searchConditions.push({
        patientId: { $in: patientIds },
      });
    }

    if (doctorIds.length > 0) {
      searchConditions.push({
        doctorId: { $in: doctorIds },
      });
    }

    stringArraySearchFields().forEach((field) => {
      searchConditions.push({
        [field]: { $regex: searchPattern, $options: "i" },
      });
    });

    searchConditions.push({
      prescriptionStatus: {
        $regex: searchPattern,
        $options: "i",
      },
    });

    filter.$or = searchConditions;
  }

  const sortBy = query.sortBy || "createdAt";
  const sortOrder = query.sortOrder === "asc" ? 1 : -1;
  const sort = {
    [sortBy]: sortOrder,
    _id: sortOrder,
  };

  const [prescriptions, totalPrescriptions] = await Promise.all([
    findAllPrescriptions({
      filter,
      sort,
      skip,
      limit,
    }),
    countPrescriptions(filter),
  ]);

  // Attach active follow-ups for this page in one query (no N+1).
  const prescriptionIds = prescriptions.map(
    (prescription) => prescription._id
  );

  const followUps = await findActiveFollowUpsByPrescriptionIds(
    prescriptionIds
  );

  const followUpMap = new Map(
    followUps.map((followUp) => [
      String(followUp.prescriptionId),
      followUp,
    ])
  );

  const prescriptionsWithFollowUps = prescriptions.map(
    (prescription) => ({
      ...prescription,
      followUp: followUpMap.get(String(prescription._id)) || null,
    })
  );

  return {
    prescriptions: prescriptionsWithFollowUps,
    pagination: {
      totalPrescriptions,
      currentPage: page,
      totalPages: Math.ceil(totalPrescriptions / limit),
      limit,
    },
  };
}

function stringArraySearchFields() {
  return STRING_ARRAY_FIELDS;
}

// --------------------------------------------------
// GET PATIENT PRESCRIPTION HISTORY
// --------------------------------------------------

// Lightweight history list for the sidebar: only the prescription publicId
// and its visit date (stored prescription date = createdAt) are returned.
async function getPatientPrescriptionHistory(patientId) {
  // Accepts the patient publicId (pat_...) or legacy Mongo _id.
  const patient = await resolvePatientByIdentifier(patientId);

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  const prescriptions = await findPrescriptionHistoryByPatientId(
    patient._id
  );

  return prescriptions.map((prescription) => ({
    publicId: prescription.publicId,
    date: prescription.createdAt,
  }));
}

// --------------------------------------------------
// GET PRESCRIPTION BY ID
// --------------------------------------------------

async function getPrescriptionById(prescriptionId) {
  const prescription =
    await resolvePrescriptionByIdentifier(prescriptionId);

  if (!prescription) {
    throw new ApiError(404, "Prescription not found");
  }

  const followUp = await findActiveFollowUpByPrescriptionId(
    prescription._id
  );

  return {
    ...prescription,
    followUp: followUp || null,
  };
}

// --------------------------------------------------
// UPDATE PRESCRIPTION (PATCH)
// --------------------------------------------------

async function updatePrescriptionById(
  prescriptionId,
  data,
  currentUserId
) {
  const hasPatientId = hasOwn(data, "patientId");
  const hasDoctorId = hasOwn(data, "doctorId");
  const hasAppointmentId = hasOwn(data, "appointmentId");

  const hasFollowUpDateField = hasOwn(data, "followUpDate");
  const followUpDateExplicitlyNull =
    hasFollowUpDateField && data.followUpDate === null;

  const normalizedFollowUpDate =
    hasFollowUpDateField && !followUpDateExplicitlyNull
      ? parseFollowUpDate(data.followUpDate)
      : null;

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const existing =
        await resolvePrescriptionDocumentByIdentifier(
          prescriptionId,
          session
        );

      if (!existing) {
        throw new ApiError(404, "Prescription not found");
      }

      const prescriptionMongoId = existing._id;
      const updateData = {};

      // Backfill opaque publicId for legacy records on first write.
      if (!existing.publicId) {
        updateData.publicId = createPrescriptionPublicId();
      }

      const finalPatientId = hasPatientId
        ? data.patientId
        : existing.patientId;

      const finalDoctorId = hasDoctorId
        ? data.doctorId
        : existing.doctorId;

      const finalAppointmentId = hasAppointmentId
        ? data.appointmentId
        : existing.appointmentId;

      if (hasPatientId) {
        await validatePatient(finalPatientId, session);
        updateData.patientId = finalPatientId;
      }

      if (hasDoctorId) {
        await validateDoctor(finalDoctorId, session);
        updateData.doctorId = finalDoctorId;
      }

      // Validate appointment + patient/doctor consistency whenever any
      // relationship field changes.
      if (hasPatientId || hasDoctorId || hasAppointmentId) {
        await validateAppointment(
          finalAppointmentId,
          finalPatientId,
          finalDoctorId,
          session
        );

        if (hasAppointmentId) {
          updateData.appointmentId = finalAppointmentId;
        }
      }

      STRING_ARRAY_FIELDS.forEach((field) => {
        if (hasOwn(data, field)) {
          updateData[field] = normalizeStringArray(
            data[field],
            field
          );
        }
      });

      const hasMedications = hasOwn(data, "medications");
      const hasSupplements = hasOwn(data, "supplements");

      let finalMedications = existing.medications || [];
      let finalSupplements = existing.supplements || [];

      if (hasMedications) {
        finalMedications = mergeEmbeddedItems(
          existing.medications || [],
          data.medications,
          "Medication"
        );
        updateData.medications = finalMedications;
      }

      if (hasSupplements) {
        finalSupplements = mergeEmbeddedItems(
          existing.supplements || [],
          data.supplements,
          "Supplement"
        );
        updateData.supplements = finalSupplements;
      }

      // Only validate medicine references when at least one embedded
      // list is part of this PATCH.
      if (hasMedications || hasSupplements) {
        await validateMedicineReferences(
          hasMedications ? finalMedications : [],
          hasSupplements ? finalSupplements : [],
          session
        );
      }

      if (hasOwn(data, "prescriptionStatus")) {
        if (!prescriptionStatuses.includes(data.prescriptionStatus)) {
          throw new ApiError(400, "Invalid prescription status");
        }

        updateData.prescriptionStatus = data.prescriptionStatus;
      }

      // Keep stock aligned with finalized prescriptions:
      // - draft -> finalized deducts the full requirement
      // - finalized edits adjust only the difference from the previous snapshot
      // - finalized -> draft restores the deducted quantities
      const finalPrescriptionStatus = hasOwn(data, "prescriptionStatus")
        ? data.prescriptionStatus
        : existing.prescriptionStatus;

      const previousStockDeductions = normalizeStoredStockDeductions(
        existing.stockDeductions
      );

      const stockRelevantChange =
        hasMedications ||
        hasSupplements ||
        (hasOwn(data, "prescriptionStatus") &&
          data.prescriptionStatus !== existing.prescriptionStatus);

      if (stockRelevantChange) {
        if (finalPrescriptionStatus === "finalized") {
          updateData.stockDeductions = await syncPrescriptionStock(
            previousStockDeductions,
            [...finalMedications, ...finalSupplements],
            session
          );
        } else if (previousStockDeductions.length > 0) {
          await restorePrescriptionStock(previousStockDeductions, session);
          updateData.stockDeductions = [];
        }
      }

      updateData.updatedBy = currentUserId;

      await updatePrescriptionRecord(
        prescriptionMongoId,
        updateData,
        session
      );

      // Follow-up sync:
      // - omitted followUpDate -> no follow-up changes (except owner sync)
      // - explicit null -> soft-delete active follow-up
      // - same date -> no unnecessary write/reset
      // - changed date -> update date + reset reminder, preserve lifecycle
      // - no active follow-up (including previously deleted) -> create
      const activeFollowUp =
        await findActiveFollowUpDocumentByPrescriptionId(
          prescriptionMongoId,
          session
        );

      if (hasFollowUpDateField) {
        if (followUpDateExplicitlyNull) {
          if (activeFollowUp) {
            await softDeleteFollowUpById(
              activeFollowUp._id,
              currentUserId,
              session
            );
          }
        } else if (!activeFollowUp) {
          await createActiveFollowUp(
            {
              prescriptionId: prescriptionMongoId,
              patientId: finalPatientId,
              doctorId: finalDoctorId,
              followUpDate: normalizedFollowUpDate,
              createdBy: currentUserId,
            },
            session
          );
        } else {
          const dateChanged =
            activeFollowUp.followUpDate.getTime() !==
            normalizedFollowUpDate.getTime();

          const ownerChanged =
            String(activeFollowUp.patientId) !==
              String(finalPatientId) ||
            String(activeFollowUp.doctorId) !==
              String(finalDoctorId);

          if (dateChanged || ownerChanged) {
            const followUpUpdateData = {};

            if (dateChanged) {
              followUpUpdateData.followUpDate =
                normalizedFollowUpDate;
              // Reset reminder state for the new date. followUpStatus
              // is intentionally preserved (lifecycle state).
              followUpUpdateData.reminder =
                createDefaultReminder();
            }

            if (ownerChanged) {
              followUpUpdateData.patientId = finalPatientId;
              followUpUpdateData.doctorId = finalDoctorId;
            }

            followUpUpdateData.updatedBy = currentUserId;

            await updateFollowUpById(
              activeFollowUp._id,
              followUpUpdateData,
              session
            );
          }
        }
      } else {
        await syncActiveFollowUpOwners(
          activeFollowUp,
          finalPatientId,
          finalDoctorId,
          currentUserId,
          session
        );
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, FOLLOWUP_DUPLICATE_MESSAGE);
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return getPrescriptionById(prescriptionId);
}

// --------------------------------------------------
// DELETE PRESCRIPTION (SOFT DELETE + ACTIVE FOLLOW-UP)
// --------------------------------------------------

async function removePrescription(prescriptionId, currentUserId) {
  const session = await mongoose.startSession();

  let deletedAt = null;
  let deletedFollowUps = 0;
  let deletedPublicId = null;

  try {
    await session.withTransaction(async () => {
      const existing =
        await resolvePrescriptionDocumentByIdentifier(
          prescriptionId,
          session
        );

      if (!existing) {
        throw new ApiError(404, "Prescription not found");
      }

      const prescriptionMongoId = existing._id;

      deletedPublicId = existing.publicId || null;

      // Backfill opaque publicId for legacy records before deleting so the
      // response exposes the public identifier instead of the Mongo _id.
      if (!deletedPublicId) {
        deletedPublicId = createPrescriptionPublicId();

        await updatePrescriptionRecord(
          prescriptionMongoId,
          { publicId: deletedPublicId },
          session
        );
      }

      // Restore deducted stock before soft-deleting the prescription.
      const previousStockDeductions = normalizeStoredStockDeductions(
        existing.stockDeductions
      );

      if (previousStockDeductions.length > 0) {
        await restorePrescriptionStock(previousStockDeductions, session);
        await updatePrescriptionRecord(
          prescriptionMongoId,
          { stockDeductions: [] },
          session
        );
      }

      const deletedPrescription = await softDeletePrescription(
        prescriptionMongoId,
        currentUserId,
        session
      );

      if (!deletedPrescription) {
        throw new ApiError(404, "Prescription not found");
      }

      deletedAt = deletedPrescription.deletedAt;

      const followUpResult =
        await softDeleteFollowUpsByPrescriptionId(
          prescriptionMongoId,
          currentUserId,
          session
        );

      deletedFollowUps = followUpResult.modifiedCount || 0;
    });
  } finally {
    await session.endSession();
  }

  return {
    publicId: deletedPublicId,
    deletedAt,
    deletedFollowUps,
  };
}

export {
  getPatientPrescriptionHistory,
  createNewPrescription,
  getAllPrescriptions,
  getPrescriptionById,
  updatePrescriptionById,
  removePrescription,
};
