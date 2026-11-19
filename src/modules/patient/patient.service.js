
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
  updatePatient,
  replacePatientContacts,
  findPossibleDuplicatePatient,
  updatePatientStatus as updatePatientStatusRecord,
  deletePatient as deletePatientRecord,
} from "./patient.repository.js";

import { Patient } from "./patient.schema.js";

// Validate MongoDB ID
function validatePatientId(patientId) {
  if (!mongoose.isValidObjectId(patientId)) {
    throw new ApiError(400, "Invalid patient ID");
  }
}

// Normalize phone number
function normalizePhone(phoneNumber) {
  if (!phoneNumber) return null;

  return phoneNumber.replace(/[\s()-]/g, "").trim();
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
      if (!mongoose.isValidObjectId(contact.relatedPatientId)) {
        throw new ApiError(400, "Invalid related patient ID");
      }

      if (
        patientId &&
        contact.relatedPatientId.toString() === patientId.toString()
      ) {
        throw new ApiError(
          400,
          "A patient cannot be linked to themselves"
        );
      }

      relatedPatient = await Patient.findOne({
        _id: contact.relatedPatientId,
        isDeleted: false,
      }).session(session);

      if (!relatedPatient) {
        throw new ApiError(404, "Related patient not found");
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

  if (query.status) {
    filter.status = query.status;
  }

  if (query.gender) {
    filter.gender = query.gender;
  }

  if (query.search?.trim()) {
    const search = query.search.trim();

    filter.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { patientCode: { $regex: search, $options: "i" } },
      { phoneNumber: { $regex: search, $options: "i" } },
    ];
  }

  const [patients, totalPatients] = await Promise.all([
    findAllPatients({
      filter,
      skip,
      limit,
      sort: { createdAt: -1 },
    }),
    countPatients(filter),
  ]);

  return {
    patients,
    pagination: {
      totalPatients,
      currentPage: page,
      totalPages: Math.ceil(totalPatients / limit),
      limit,
    },
  };
}

// GET PATIENT BY ID
async function getPatientById(patientId) {
  validatePatientId(patientId);

  const patient = await findPatientById(patientId);

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  return attachPatientRelationships(patient);
}

// UPDATE PATIENT
async function updatePatientById(patientId, updateData, updatedBy) {
  validatePatientId(patientId);

  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const existingPatient = await Patient.findOne({
        _id: patientId,
        isDeleted: false,
      }).session(session);

      if (!existingPatient) {
        throw new ApiError(404, "Patient not found");
      }

      const {
        contacts,
        ...details
      } = updateData;

      const updateFields = {
        ...details,
        updatedBy,
      };

      if (details.phoneNumber !== undefined) {
        updateFields.phoneNumber = normalizePhone(
          details.phoneNumber
        );
      }

      result = await updatePatient(
        patientId,
        updateFields,
        session
      );

      if (contacts !== undefined) {
        const preparedContacts = await prepareContacts(
          patientId,
          contacts,
          session
        );

        await replacePatientContacts(
          patientId,
          preparedContacts,
          session
        );
      }
    });

    const patient = await findPatientById(patientId);

    return attachPatientRelationships(patient);
  } finally {
    await session.endSession();
  }
}

// ACTIVATE / DEACTIVATE PATIENT
async function changePatientStatus(
  patientId,
  status,
  updatedBy
) {
  validatePatientId(patientId);

  if (!["Active", "Inactive"].includes(status)) {
    throw new ApiError(400, "Invalid patient status");
  }

  const patient = await updatePatientStatusRecord(
    patientId,
    status,
    updatedBy
  );

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  return patient;
}

// DELETE PATIENT (SOFT DELETE)
async function removePatient(patientId, deletedBy) {
  validatePatientId(patientId);

  const session = await mongoose.startSession();

  let deletedPatient;

  try {
    await session.withTransaction(async () => {
      const existingPatient = await Patient.findOne({
        _id: patientId,
        isDeleted: false,
      }).session(session);

      if (!existingPatient) {
        throw new ApiError(404, "Patient not found");
      }

      deletedPatient = await deletePatientRecord(
        patientId,
        deletedBy,
        session
      );

      // Remove this patient's contact relationships.
      await deletePatientContacts(patientId, session);
    });

    return {
      patientId: deletedPatient._id,
      patientCode: deletedPatient.patientCode,
      fullName: deletedPatient.fullName,
      deletedAt: deletedPatient.deletedAt,
    };
  } finally {
    await session.endSession();
  }
}

export {
  createNewPatient,
  getAllPatients,
  getPatientById,
  updatePatientById,
  changePatientStatus,
  removePatient,
};
