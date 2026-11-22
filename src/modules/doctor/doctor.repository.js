
import { Doctor } from "./doctor.schema.js";

// Create doctor
function createDoctor(doctorData) {
  return Doctor.create(doctorData);
}

// Find doctor by ID
function findDoctorById(doctorId) {
  return Doctor.findById(doctorId)
    .populate("userId", "fullName email isActive")
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email");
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
    .populate("userId", "fullName email isActive")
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
  return Doctor.findByIdAndUpdate(
    doctorId,
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    }
  )
    .populate("userId", "fullName email isActive")
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email");
}

// Activate / deactivate doctor
function updateDoctorStatus(doctorId, isActive, updatedBy) {
  return Doctor.findByIdAndUpdate(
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
  )
    .populate("userId", "fullName email isActive")
    .populate("updatedBy", "fullName email");
}

export {
  createDoctor,
  findDoctorById,
  findDoctorByUserId,
  findDoctorByRegistrationNumber,
  findAllDoctors,
  countDoctors,
  updateDoctor,
  updateDoctorStatus,
};
