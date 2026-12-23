
import {
  Patient,
  PatientContact
} from "./patient.schema.js";
import { getNextSequence } from "../../utils/counter.utils.js";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

 async function findPossibleDuplicatePatient({
  fullName,
  dateOfBirth,
  gender,
  phoneNumber,
}) {
  const filter = {
    fullName: {
      $regex: `^${escapeRegex(fullName.trim())}$`,
      $options: "i",
    },
    gender,
    isDeleted: false,
  };

  if (dateOfBirth) {
    // DOB + name + gender is the primary identity check.
    filter.dateOfBirth = new Date(dateOfBirth);
  } else if (phoneNumber) {
    // Without DOB, use the phone as an additional matching detail.
    filter.phoneNumber = phoneNumber;
  } else {
    // Without DOB or phone, there isn't enough information
    // to safely reject a registration automatically.
    return null;
  }

  return Patient.findOne(filter)
    .select("_id publicId patientCode fullName dateOfBirth gender phoneNumber isActive")
    .lean();
}

// Generate patient code

async function generatePatientCode(session) {
  const sequence = await getNextSequence("patientCode", session);

  return `PAT-${String(sequence).padStart(6, "0")}`;
}

// Create patient
async function createPatient(patientData, session) {
  const [patient] = await Patient.create(
    [patientData],
    { session }
  );

  return patient;
}

// Create patient contacts
async function createPatientContacts(contacts, session) {
  if (!contacts.length) return [];

  return PatientContact.insertMany(contacts, { session });
}

// Find patient contacts
async function findPatientContacts(patientId) {
  return PatientContact.find({ patientId })
    .populate(
      "relatedPatientId",
      "publicId patientCode fullName phoneNumber isActive"
    )
    .sort({ isPrimary: -1, createdAt: 1 })
    .lean();
}

// Find patients linked as contacts to another patient
async function findLinkedPatients(patientId) {
  return PatientContact.find({
    relatedPatientId: patientId,
  })
    .populate(
      "patientId",
      "publicId patientCode fullName dateOfBirth age gender phoneNumber isActive"
    )
    .lean();
}

// Delete all contact relationships for a patient
async function deletePatientContacts(patientId, session) {
  return PatientContact.deleteMany(
    {
      $or: [
        { patientId },
        { relatedPatientId: patientId },
      ],
    },
    { session }
  );
}

// Get all patients
async function findAllPatients({
  filter,
  skip,
  limit,
  sort,
}) {
  return Patient.find(filter)
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean({ virtuals: true });
}

// Count patients
async function countPatients(filter) {
  return Patient.countDocuments(filter);
}

// Get patient by ID
async function findPatientById(patientId) {
  return Patient.findOne({
    _id: patientId,
    isDeleted: false,
  })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .lean({ virtuals: true });
}

// Get patient by opaque public ID
async function findPatientByPublicId(publicId) {
  if (!publicId) {
    return null;
  }

  return Patient.findOne({
    publicId,
    isDeleted: false,
  })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .lean({ virtuals: true });
}

// Find duplicate phone is intentionally NOT used.
// Shared phone numbers are allowed.

// Update patient
async function updatePatient(patientId, updateData, session) {
  return Patient.findOneAndUpdate(
    {
      _id: patientId,
      isDeleted: false,
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
      session,
    }
  );
}

// Replace patient contacts
async function replacePatientContacts(
  patientId,
  contacts,
  session
) {
  await PatientContact.deleteMany(
    { patientId },
    { session }
  );

  if (!contacts.length) return [];

  return PatientContact.insertMany(
    contacts.map((contact) => ({
      ...contact,
      patientId,
    })),
    { session }
  );
}

// Update patient status
async function updatePatientStatus(patientId, isActive, updatedBy) {
  return Patient.findOneAndUpdate(
    {
      _id: patientId,
      isDeleted: false,
    },
    {
      $set: {
        isActive,
        updatedBy,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );
}

// Soft delete patient
async function deletePatient(patientId, deletedBy, session) {
  return Patient.findOneAndUpdate(
    {
      _id: patientId,
      isDeleted: false,
    },
    {
      $set: {
        isDeleted: true,
        isActive  : false,
        deletedAt: new Date(),
        deletedBy,
      },
    },
    {
      new: true,
      session,
    }
  );
}

export {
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
  updatePatientStatus,
  deletePatient,
  findPossibleDuplicatePatient
};
