import { Prescription } from "./prescription.schema.js";
import { Patient } from "../patient/patient.schema.js";
import { Doctor } from "../doctor/doctor.schema.js";
import { User } from "../users/user.schema.js";
import { Appointment } from "../appointments/appointment.schema.js";
import { Medicine } from "../medicines/medicine.schema.js";

// Create prescription
async function createPrescription(prescriptionData, session) {
  const [prescription] = await Prescription.create(
    [prescriptionData],
    { session }
  );

  return prescription;
}

// List prescriptions with populated patient/doctor/appointment details.
function findAllPrescriptions({ filter, sort, skip, limit }) {
  return Prescription.find(filter)
    .populate({
      path: "patientId",
      select: "patientCode fullName age gender phoneNumber",
      match: { isDeleted: { $ne: true } },
    })
    .populate({
      path: "doctorId",
      select: "registrationNumber qualification specialization consultationFee userId",
      populate: {
        path: "userId",
        select: "fullName email isActive",
      },
    })
    .populate({
      path: "appointmentId",
      select: "appointmentDateTime appointmentType appointmentStatus",
      match: { isDeleted: { $ne: true } },
    })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
}

function countPrescriptions(filter) {
  return Prescription.countDocuments(filter);
}

// Lightweight fields for the prescription history sidebar of a patient.
// Uses the existing { patientId, isDeleted, createdAt } compound index:
// equality on patientId + isDeleted gives the createdAt sort directly.
function findPrescriptionHistoryByPatientId(patientId) {
  return Prescription.find({
    patientId,
    isDeleted: false,
  })
    .select("publicId createdAt -_id")
    .sort({ createdAt: -1 })
    .lean();
}

// Detailed prescription lookup with medicine details populated.
function populateDetailedPrescription(query) {
  return query
    .populate({
      path: "patientId",
      select:
        "patientCode fullName age dateOfBirth gender phoneNumber",
      match: { isDeleted: { $ne: true } },
    })
    .populate({
      path: "doctorId",
      select: "registrationNumber qualification specialization consultationFee userId",
      populate: {
        path: "userId",
        select: "fullName email isActive",
      },
    })
    .populate({
      path: "appointmentId",
      select:
        "appointmentDateTime appointmentType appointmentStatus disease severityRating",
      match: { isDeleted: { $ne: true } },
    })
    .populate(
      "medications.medicineId",
      "medicineName medicineType route isAvailableInClinic stockItemId isActive"
    )
    .populate(
      "supplements.medicineId",
      "medicineName medicineType route isAvailableInClinic stockItemId isActive"
    )
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email");
}

function findPrescriptionById(prescriptionId) {
  return populateDetailedPrescription(
    Prescription.findOne({
      _id: prescriptionId,
      isDeleted: { $ne: true },
    })
  ).lean();
}

// Find detailed prescription by opaque public ID (URL identifier).
function findPrescriptionByPublicId(publicId) {
  if (!publicId) {
    return Promise.resolve(null);
  }

  return populateDetailedPrescription(
    Prescription.findOne({
      publicId,
      isDeleted: { $ne: true },
    })
  ).lean();
}

// Find prescription document for transactional update.
function findPrescriptionDocumentById(prescriptionId, session) {
  return Prescription.findOne({
    _id: prescriptionId,
    isDeleted: { $ne: true },
  })
    .session(session || null)
    .lean();
}

// Find prescription document by opaque public ID for transactional update.
function findPrescriptionDocumentByPublicId(publicId, session) {
  if (!publicId) {
    return Promise.resolve(null);
  }

  return Prescription.findOne({
    publicId,
    isDeleted: { $ne: true },
  })
    .session(session || null)
    .lean();
}

// Update prescription fields.
function updatePrescriptionById(prescriptionId, updateData, session) {
  return Prescription.findOneAndUpdate(
    {
      _id: prescriptionId,
      isDeleted: { $ne: true },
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

// Soft-delete prescription.
function softDeletePrescription(prescriptionId, deletedBy, session) {
  return Prescription.findOneAndUpdate(
    {
      _id: prescriptionId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: deletedBy || null,
      },
    },
    {
      new: true,
      session,
    }
  );
}

// Active patient lookup for relationship validation.
function findActivePatient(patientId, session) {
  return Patient.findOne({
    _id: patientId,
    isActive: true,
    isDeleted: { $ne: true },
  })
    .select("_id fullName isActive")
    .session(session || null)
    .lean();
}

// Active doctor + user status lookup for relationship validation.
function findActiveDoctor(doctorId, session) {
  return Doctor.findOne({
    _id: doctorId,
    isActive: true,
  })
    .select("_id userId isActive")
    .populate({
      path: "userId",
      select: "isActive",
    })
    .session(session || null)
    .lean();
}

// Active appointment lookup for relationship validation.
function findAppointmentForPrescription(appointmentId, session) {
  return Appointment.findOne({
    _id: appointmentId,
    isDeleted: { $ne: true },
  })
    .select("_id patientId doctorId appointmentDateTime appointmentStatus")
    .session(session || null)
    .lean();
}

// Bulk medicine validation query.
function findMedicinesByIds(medicineIds, session) {
  return Medicine.find({
    _id: { $in: medicineIds },
  })
    .select("_id medicineName isActive")
    .session(session || null)
    .lean();
}

// Search helper: matching patient IDs.
function findPatientIdsBySearch(searchPattern) {
  return Patient.find({
    isDeleted: { $ne: true },
    $or: [
      { fullName: { $regex: searchPattern, $options: "i" } },
      { patientCode: { $regex: searchPattern, $options: "i" } },
      { phoneNumber: { $regex: searchPattern, $options: "i" } },
    ],
  }).distinct("_id");
}

// Search helper: matching doctor IDs (profile fields + linked user account).
async function findDoctorIdsBySearch(searchPattern) {
  const users = await User.find({
    $or: [
      { fullName: { $regex: searchPattern, $options: "i" } },
      { email: { $regex: searchPattern, $options: "i" } },
    ],
  })
    .select("_id")
    .lean();

  const userIds = users.map((user) => user._id);

  const doctorConditions = [
    { registrationNumber: { $regex: searchPattern, $options: "i" } },
    { qualification: { $regex: searchPattern, $options: "i" } },
    { specialization: { $regex: searchPattern, $options: "i" } },
    { phoneNumber: { $regex: searchPattern, $options: "i" } },
  ];

  if (userIds.length > 0) {
    doctorConditions.push({ userId: { $in: userIds } });
  }

  return Doctor.find({
    $or: doctorConditions,
  }).distinct("_id");
}

export {
  createPrescription,
  findAllPrescriptions,
  countPrescriptions,
  findPrescriptionHistoryByPatientId,
  findPrescriptionById,
  findPrescriptionByPublicId,
  findPrescriptionDocumentById,
  findPrescriptionDocumentByPublicId,
  updatePrescriptionById,
  softDeletePrescription,
  findActivePatient,
  findActiveDoctor,
  findAppointmentForPrescription,
  findMedicinesByIds,
  findPatientIdsBySearch,
  findDoctorIdsBySearch,
};
