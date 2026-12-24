
import crypto from "node:crypto";
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  generatePatientCode,
  createPatient,
  createPatientContacts,
  findPatientContacts,
  findLinkedPatients,
  deletePatientContacts,
  findAllPatients,
  countPatients,
  findPatientById,
  findPatientByPublicId,
  updatePatient,
  replacePatientContacts,
  findPossibleDuplicatePatient,
  updatePatientStatus as updatePatientStatusRecord,
  deletePatient as deletePatientRecord,
} from "./patient.repository.js";

import {
  Patient,
  PatientContact,
} from "./patient.schema.js";

function createPatientPublicId() {
  return `pat_${crypto.randomUUID()}`;
}

// Resolve a URL identifier: opaque publicId first, Mongo _id accepted for
// backward compatibility. Legacy records are backfilled with a publicId.
async function resolvePatientByIdentifier(identifier) {
  const value = typeof identifier === "string" ? identifier.trim() : "";

  if (!value) {
    return null;
  }

  const byPublicId = await findPatientByPublicId(value);
  if (byPublicId) {
    return byPublicId;
  }

  if (!mongoose.isValidObjectId(value)) {
    return null;
  }

  const byMongoId = await findPatientById(value);
  if (!byMongoId) {
    return null;
  }

  if (!byMongoId.publicId) {
    await updatePatient(byMongoId._id, {
      publicId: createPatientPublicId(),
    });
    return findPatientById(byMongoId._id);
  }

  return byMongoId;
}

// Normalize phone number
function normalizePhone(phoneNumber) {
  if (!phoneNumber) return null;

  return phoneNumber.replace(/[\s()-]/g, "").trim();
}

function normalizeDiagnosis(diagnosis) {
  if (!Array.isArray(diagnosis)) {
    return [];
  }

  const seen = new Set();

  return diagnosis
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => {
      if (!item) {
        return false;
      }

      const key = item.toLowerCase();

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
}


function normalizeComparableValue(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  return value;
}

function isSamePatientValue(currentValue, newValue) {
  const current = normalizeComparableValue(currentValue);
  const incoming = normalizeComparableValue(newValue);

  return current === incoming;
}

// Compare family contacts without comparing MongoDB-generated fields.
function normalizeContact(contact) {
  return {
    relatedPatientId: contact.relatedPatientId
      ? contact.relatedPatientId.toString()
      : null,

    contactName: contact.contactName?.trim() || "",

    relationshipToPatient:
      contact.relationshipToPatient || "Other",

    phoneNumber: normalizePhone(contact.phoneNumber),

    isPrimary: Boolean(contact.isPrimary),

    canReceiveReminders: Boolean(
      contact.canReceiveReminders
    ),

    consentForReminders: Boolean(
      contact.consentForReminders
    ),
  };
}

function areContactsEqual(existingContacts, newContacts) {
  if (existingContacts.length !== newContacts.length) {
    return false;
  }

  const existing = existingContacts
    .map(normalizeContact)
    .sort((a, b) =>
      JSON.stringify(a).localeCompare(JSON.stringify(b))
    );

  const incoming = newContacts
    .map(normalizeContact)
    .sort((a, b) =>
      JSON.stringify(a).localeCompare(JSON.stringify(b))
    );

  return JSON.stringify(existing) === JSON.stringify(incoming);
}


// Validate and prepare contacts
async function prepareContacts(patientId, contacts = [], session) {
  if (!Array.isArray(contacts)) {
    throw new ApiError(400, "Contacts must be an array");
  }

  const preparedContacts = [];

  for (const contact of contacts) {
    let relatedPatient = null;

    if (contact.relatedPatientId) {
      const relatedIdentifier =
        typeof contact.relatedPatientId === "string"
          ? contact.relatedPatientId.trim()
          : "";

      if (!relatedIdentifier) {
        throw new ApiError(400, "Invalid related patient ID");
      }

      const relatedFilter = mongoose.isValidObjectId(relatedIdentifier)
        ? {
            $or: [
              { _id: relatedIdentifier },
              { publicId: relatedIdentifier },
            ],
            isDeleted: false,
          }
        : { publicId: relatedIdentifier, isDeleted: false };

      relatedPatient = await Patient.findOne(relatedFilter).session(session);

      if (!relatedPatient) {
        throw new ApiError(404, "Related patient not found");
      }

      if (
        patientId &&
        relatedPatient._id.toString() === patientId.toString()
      ) {
        throw new ApiError(
          400,
          "A patient cannot be linked to themselves"
        );
      }
    }

    const contactName =
      contact.contactName?.trim() ||
      relatedPatient?.fullName;

    if (!contactName) {
      throw new ApiError(
        400,
        "Contact name is required"
      );
    }

    const phoneNumber = normalizePhone(
      contact.phoneNumber || relatedPatient?.phoneNumber
    );

    if (
      contact.canReceiveReminders &&
      !contact.consentForReminders
    ) {
      throw new ApiError(
        400,
        "Consent is required before enabling appointment reminders"
      );
    }

    preparedContacts.push({
      relatedPatientId: relatedPatient?._id || null,
      contactName,
      relationshipToPatient:
        contact.relationshipToPatient || "Other",
      phoneNumber,
      isPrimary: Boolean(contact.isPrimary),
      canReceiveReminders: Boolean(contact.canReceiveReminders),
      consentForReminders: Boolean(contact.consentForReminders),
    });
  }

  const primaryContacts = preparedContacts.filter(
    (contact) => contact.isPrimary
  );

  if (primaryContacts.length > 1) {
    throw new ApiError(
      400,
      "Only one primary contact is allowed per patient"
    );
  }

  return preparedContacts;
}

// Attach family relationship details
async function attachPatientRelationships(patient) {
  const [contacts, linkedPatients] = await Promise.all([
    findPatientContacts(patient._id),
    findLinkedPatients(patient._id),
  ]);

  return {
    ...patient,
    contacts,
    linkedPatients: linkedPatients.map((item) => ({
      relationship: item.relationshipToPatient,
      patient: item.patientId,
    })),
  };
}

// CREATE PATIENT
async function createNewPatient(patientData, createdBy) {

  const normalizedPhone = patientData.phoneNumber
    ? patientData.phoneNumber.replace(/[\s()-]/g, "")
    : undefined;

  const duplicate = await findPossibleDuplicatePatient({
    fullName: patientData.fullName,
    dateOfBirth: patientData.dateOfBirth,
    gender: patientData.gender,
    phoneNumber: normalizedPhone,
  });

  if (duplicate) {
    throw new ApiError(
      409,
      `A patient with these details already exists. Patient Code: ${duplicate.patientCode}`
    );
  }
  
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const {
        contacts = [],
        ...details
      } = patientData;

      const patientCode = await generatePatientCode(session);

      const preparedContacts = await prepareContacts(
        null,
        contacts,
        session
      );

      const patient = await createPatient(
        {
          ...details,
          diagnosis: normalizeDiagnosis(details.diagnosis),
          patientCode,
          phoneNumber: normalizePhone(details.phoneNumber),
          createdBy,
        },
        session
      );

      if (preparedContacts.length) {
        await createPatientContacts(
          preparedContacts.map((contact) => ({
            ...contact,
            patientId: patient._id,
          })),
          session
        );
      }

      result = patient;
    });

    return attachPatientRelationships(result.toObject());
  } finally {
    await session.endSession();
  }
}

// GET ALL PATIENTS
async function getAllPatients(query) {
  const page = Math.max(Number(query.page) || 1, 1);

  const limit = Math.min(
    Math.max(Number(query.limit) || 10, 1),
    100
  );

  const skip = (page - 1) * limit;

  const filter = {
    isDeleted: false,
  };

  // Filter by active/inactive patients
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true";
  }

  // Filter by gender
  if (query.gender) {
    filter.gender = query.gender;
  }

  // Search patients
  if (query.search?.trim()) {
    const search = query.search.trim();

    filter.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { patientCode: { $regex: search, $options: "i" } },
      { phoneNumber: { $regex: search, $options: "i" } },
    ];
  }

  const [patients, filteredTotalPatients, activePatients, totalNonDeletedPatients] =
    await Promise.all([
      findAllPatients({
        filter,
        skip,
        limit,
        sort: { createdAt: -1 },
      }),
      countPatients(filter),
      countPatients({ isDeleted: false, isActive: true }),
      countPatients({ isDeleted: false }),
    ]);

  return {
    patients,
    pagination: {
      // Filtered count for the current query (used by table pagination).
      totalPatients: filteredTotalPatients,
      currentPage: page,
      totalPages: Math.ceil(filteredTotalPatients / limit),
      limit,
    },
    // Global (non-deleted) totals for cards; independent of search/filter/page.
    summary: {
      totalPatients: totalNonDeletedPatients,
      activePatients,
      inactivePatients: Math.max(totalNonDeletedPatients - activePatients, 0),
    },
  };
}

// GET PATIENT BY ID
async function getPatientById(patientId) {
  const patient = await resolvePatientByIdentifier(patientId);

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  return attachPatientRelationships(patient);
}

// UPDATE PATIENT

async function updatePatientById(patientId, updateData, updatedBy) {
  const resolvedPatient = await resolvePatientByIdentifier(patientId);

  if (!resolvedPatient) {
    throw new ApiError(404, "Patient not found");
  }

  const patientRecordId = resolvedPatient._id;

  const session = await mongoose.startSession();

  let changed = false;

  try {
    await session.withTransaction(async () => {
      const existingPatient = await Patient.findOne({
        _id: patientRecordId,
        isDeleted: false,
      }).session(session);

      if (!existingPatient) {
        throw new ApiError(404, "Patient not found");
      }

      const {
        contacts,
        ...details
      } = updateData;

      const changedFields = {};

      // Compare only the fields supplied in the request.
      for (const [field, incomingValue] of Object.entries(details)) {
        let currentValue = existingPatient[field];
        let newValue = incomingValue;

        // Normalize phone numbers before comparison.
        if (field === "phoneNumber") {
          currentValue = normalizePhone(currentValue);
          newValue = normalizePhone(newValue);
        }

        // Compare dates by their timestamps.
        if (field === "dateOfBirth") {
          currentValue = currentValue
            ? new Date(currentValue).getTime()
            : null;

          newValue = newValue
            ? new Date(newValue).getTime()
            : null;
        }

        // Normalize age to a number.
        if (field === "age") {
          currentValue =
            currentValue === null || currentValue === undefined
              ? null
              : Number(currentValue);

          newValue =
            newValue === null || newValue === ""
              ? null
              : Number(newValue);
        }

        // Normalize optional empty values.
        if (field === "phoneNumber" || field === "dateOfBirth") {
          currentValue = currentValue || null;
          newValue = newValue || null;
        }

        if (field === "fullName" || field === "address") {
          currentValue = currentValue?.trim() || "";
          newValue = newValue?.trim() || "";
        }

        if (field === "diagnosis") {
          currentValue = normalizeDiagnosis(currentValue);
          newValue = normalizeDiagnosis(newValue);

          if (JSON.stringify(currentValue) === JSON.stringify(newValue)) {
            continue;
          }

          changedFields[field] = newValue;
          continue;
        }

        if (!isSamePatientValue(currentValue, newValue)) {
          changedFields[field] = incomingValue;
        }
      }

      // Check family contacts if the contacts key was supplied.
      let contactsChanged = false;
      let preparedContacts = [];

      if (contacts !== undefined) {
        preparedContacts = await prepareContacts(
          patientRecordId,
          contacts,
          session
        );

        const existingContacts = await PatientContact.find({
          patientId: patientRecordId,
        })
          .session(session)
          .lean();

        contactsChanged = !areContactsEqual(
          existingContacts,
          preparedContacts
        );
      }

      // No patient details or contacts have changed.
      if (
        Object.keys(changedFields).length === 0 &&
        !contactsChanged
      ) {
        changed = false;
        return;
      }

      // Update patient details only if something changed.
      if (Object.keys(changedFields).length > 0) {
        const updateFields = {
          ...changedFields,
          updatedBy,
        };

        if (changedFields.phoneNumber !== undefined) {
          updateFields.phoneNumber = normalizePhone(
            changedFields.phoneNumber
          );
        }

        await updatePatient(
          patientRecordId,
          updateFields,
          session
        );
      }

      // Replace contacts only if their actual data changed.
      if (contactsChanged) {
        await replacePatientContacts(
          patientRecordId,
          preparedContacts,
          session
        );
      }

      changed = true;
    });

    const patient = await findPatientById(patientRecordId);

    if (!patient) {
      throw new ApiError(404, "Patient not found");
    }

    const patientWithRelationships =
      await attachPatientRelationships(patient);

    return {
      patient: patientWithRelationships,
      changed,
      message: changed
        ? "Patient updated successfully."
        : "No changes detected. Patient information is already up to date.",
    };
  } finally {
    await session.endSession();
  }
}


// ACTIVATE / DEACTIVATE PATIENT
async function changePatientStatus(patientId, isActive, updatedBy) {
  if (typeof isActive !== "boolean") {
    throw new ApiError(400, "isActive must be a boolean");
  }

  const resolvedPatient = await resolvePatientByIdentifier(patientId);

  if (!resolvedPatient) {
    throw new ApiError(404, "Patient not found");
  }

  const patient = await updatePatientStatusRecord(
    resolvedPatient._id,
    isActive,
    updatedBy
  );

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  return patient;
}
// DELETE PATIENT (SOFT DELETE)
async function removePatient(patientId, deletedBy) {
  const resolvedPatient = await resolvePatientByIdentifier(patientId);

  if (!resolvedPatient) {
    throw new ApiError(404, "Patient not found");
  }

  const patientRecordId = resolvedPatient._id;

  const session = await mongoose.startSession();

  let deletedPatient;

  try {
    await session.withTransaction(async () => {
      const existingPatient = await Patient.findOne({
        _id: patientRecordId,
        isDeleted: false,
      }).session(session);

      if (!existingPatient) {
        throw new ApiError(404, "Patient not found");
      }

      deletedPatient = await deletePatientRecord(
        patientRecordId,
        deletedBy,
        session
      );

      // Remove this patient's contact relationships.
      await deletePatientContacts(patientRecordId, session);
    });

    return {
      patientId: deletedPatient._id,
      publicId: deletedPatient.publicId,
      patientCode: deletedPatient.patientCode,
      fullName: deletedPatient.fullName,
      deletedAt: deletedPatient.deletedAt,
    };
  } finally {
    await session.endSession();
  }
}

export {
  resolvePatientByIdentifier,
  createNewPatient,
  getAllPatients,
  getPatientById,
  updatePatientById,
  changePatientStatus,
  removePatient,
};
