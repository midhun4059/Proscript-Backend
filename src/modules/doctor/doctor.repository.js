
import { Doctor } from "./doctor.schema.js";

const DOCTOR_POPULATE = [
  { path: "userId", select: "fullName email isActive roleId", populate: { path: "roleId", select: "roleName" } },
  { path: "createdBy", select: "fullName email" },
  { path: "updatedBy", select: "fullName email" },
];

function populateDoctorQuery(query) {
  return query
    .populate(DOCTOR_POPULATE[0])
    .populate(DOCTOR_POPULATE[1])
    .populate(DOCTOR_POPULATE[2]);
}

// Create doctor
function createDoctor(doctorData) {
  return Doctor.create(doctorData);
}

// Find doctor by public ID (opaque URL identifier)
function findDoctorByPublicId(publicId) {
  return populateDoctorQuery(Doctor.findOne({ publicId }));
}

// Find doctor by internal Mongo ID
function findDoctorById(doctorId) {
  return populateDoctorQuery(Doctor.findById(doctorId));
}

// Find doctor by User ID
function findDoctorByUserId(userId) {
  return Doctor.findOne({ userId });
}

// Find doctor by registration number
function findDoctorByRegistrationNumber(registrationNumber) {
  return Doctor.findOne({ registrationNumber });
}

// Get all doctors
function findAllDoctors({ filter, skip, limit, sort }) {
  return Doctor.find(filter)
    .populate({
      path: "userId",
      select: "fullName email isActive roleId",
      populate: { path: "roleId", select: "roleName" },
    })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
}

// Count doctors
function countDoctors(filter) {
  return Doctor.countDocuments(filter);
}

// Update doctor
function updateDoctor(doctorId, updateData) {
  return populateDoctorQuery(
    Doctor.findByIdAndUpdate(
      doctorId,
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    ),
  );
}

// Activate / deactivate doctor
function updateDoctorStatus(doctorId, isActive, updatedBy) {
  return populateDoctorQuery(
    Doctor.findByIdAndUpdate(
      doctorId,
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
    ),
  );
}

export {
  createDoctor,
  findDoctorById,
  findDoctorByPublicId,
  findDoctorByUserId,
  findDoctorByRegistrationNumber,
  findAllDoctors,
  countDoctors,
  updateDoctor,
  updateDoctorStatus,
};
