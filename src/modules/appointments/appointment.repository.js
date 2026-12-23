import mongoose from "mongoose";

import { Appointment } from "./appointment.schema.js";
import { Patient } from "../patient/patient.schema.js";
import { Doctor } from "../doctor/doctor.schema.js";
import { User } from "../users/user.schema.js";

// Create appointment
async function createAppointment(appointmentData, session) {
  const [appointment] = await Appointment.create(
    [appointmentData],
    { session }
  );

  return appointment;
}

// Find all appointments
function findAllAppointments({
  filter,
  skip,
  limit,
}) {
  return Appointment.find(filter)
    .populate(
      "patientId",
      "publicId patientCode fullName age gender phoneNumber"
    )
    .populate({
      path: "doctorId",
      select: "publicId registrationNumber qualification specialization userId",
      populate: {
        path: "userId",
        select: "fullName email isActive",
      },
    })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .sort({ appointmentDateTime: 1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

// Count appointments
function countAppointments(filter) {
  return Appointment.countDocuments(filter);
}

// Find appointment by ID
function findAppointmentById(appointmentId) {
  return Appointment.findOne({
    _id: appointmentId,
    isDeleted: { $ne: true },
  })
    .populate(
      "patientId",
      "publicId patientCode fullName age gender phoneNumber"
    )
    .populate({
      path: "doctorId",
      select: "publicId registrationNumber qualification specialization userId",
      populate: {
        path: "userId",
        select: "fullName email isActive",
      },
    })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .lean();
}

// Find appointment by opaque public ID
function findAppointmentByPublicId(publicId) {
  if (!publicId) {
    return null;
  }

  return Appointment.findOne({
    publicId,
    isDeleted: { $ne: true },
  })
    .populate(
      "patientId",
      "publicId patientCode fullName age gender phoneNumber"
    )
    .populate({
      path: "doctorId",
      select: "publicId registrationNumber qualification specialization userId",
      populate: {
        path: "userId",
        select: "fullName email isActive",
      },
    })
    .populate("createdBy", "fullName email")
    .populate("updatedBy", "fullName email")
    .lean();
}

// Find patient
function findActivePatient(patientId, session) {
  return Patient.findOne({
    _id: patientId,
    isActive: true,
    isDeleted: false,
  }).session(session || null);
}

// Find doctor and associated user
function findActiveDoctor(doctorId, session) {
  return Doctor.findOne({
    _id: doctorId,
    isActive: true,
  })
    .populate({
      path: "userId",
      select: "fullName email isActive roleId",
    })
    .session(session || null);
}

// Count previous appointments for one patient
function countPatientAppointments(patientId) {
  return Appointment.countDocuments({
    patientId,
    isDeleted: { $ne: true },
  });
}

// Count appointments for multiple patients.
// Used to calculate existingPatient without an individual query per row.
async function countAppointmentsByPatients(patientIds) {
  if (!patientIds.length) return new Map();

  const results = await Appointment.aggregate([
    {
      $match: {
        isDeleted: { $ne: true },
        patientId: {
          $in: patientIds.map(
            (id) => new mongoose.Types.ObjectId(id)
          ),
        },
      },
    },
    {
      $group: {
        _id: "$patientId",
        total: { $sum: 1 },
      },
    },
  ]);

  return new Map(
    results.map((item) => [
      item._id.toString(),
      item.total,
    ])
  );
}

// Search patient IDs for appointment search.
// The caller passes an escaped regex pattern.
function findPatientIdsBySearch(searchPattern) {
  return Patient.find({
    isDeleted: false,
    $or: [
      { fullName: { $regex: searchPattern, $options: "i" } },
      { patientCode: { $regex: searchPattern, $options: "i" } },
      { phoneNumber: { $regex: searchPattern, $options: "i" } },
    ],
  }).distinct("_id");
}

// Search doctor IDs by user name/email or doctor profile fields.
// The caller passes an escaped regex pattern.
async function findDoctorIdsBySearch(searchPattern) {
  const [userIds, doctorIds] = await Promise.all([
    User.find({
      isActive: true,
      $or: [
        { fullName: { $regex: searchPattern, $options: "i" } },
        { email: { $regex: searchPattern, $options: "i" } },
      ],
    }).distinct("_id"),
    Doctor.find({
      isActive: true,
      $or: [
        {
          registrationNumber: {
            $regex: searchPattern,
            $options: "i",
          },
        },
        { specialization: { $regex: searchPattern, $options: "i" } },
        { qualification: { $regex: searchPattern, $options: "i" } },
      ],
    }).distinct("_id"),
  ]);

  const doctorsByUser = userIds.length
    ? await Doctor.find({
        isActive: true,
        userId: { $in: userIds },
      }).distinct("_id")
    : [];

  return [
    ...new Set(
      [...doctorIds, ...doctorsByUser].map((id) => id.toString())
    ),
  ];
}

// Update appointment
function updateAppointment(
  appointmentId,
  updateData,
  session
) {
  return Appointment.findByIdAndUpdate(
    appointmentId,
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

// Find appointment document for update
function findAppointmentDocument(appointmentId, session) {
  return Appointment.findOne({
    _id: appointmentId,
    isDeleted: { $ne: true },
  }).session(session || null);
}

// Find another active appointment occupying the same doctor slot.
function findConflictingAppointment(
  doctorId,
  appointmentDateTime,
  excludeAppointmentId,
  session
) {
  const filter = {
    doctorId,
    appointmentDateTime,
    reservesSlot: true,
    isDeleted: { $ne: true },
  };

  if (excludeAppointmentId) {
    filter._id = { $ne: excludeAppointmentId };
  }

  return Appointment.findOne(filter).session(session || null).lean();
}

// Get appointments for a particular patient, excluding an appointment if needed.
function findPreviousPatientAppointment(
  patientId,
  excludeAppointmentId
) {
  const filter = {
    patientId,
    isDeleted: { $ne: true },
  };

  if (excludeAppointmentId) {
    filter._id = { $ne: excludeAppointmentId };
  }

  return Appointment.exists(filter);
}

// Soft delete an appointment and release its doctor slot.
function deleteAppointment(
  appointmentId,
  deletedBy,
  session
) {
  return Appointment.findOneAndUpdate(
    {
      _id: appointmentId,
      isDeleted: { $ne: true },
    },
    {
      $set: {
        isDeleted: true,
        reservesSlot: false,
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
  createAppointment,
  findAllAppointments,
  countAppointments,
  findAppointmentById,
  findAppointmentByPublicId,
  findActivePatient,
  findActiveDoctor,
  countPatientAppointments,
  countAppointmentsByPatients,
  findPatientIdsBySearch,
  findDoctorIdsBySearch,
  updateAppointment,
  findAppointmentDocument,
  findConflictingAppointment,
  findPreviousPatientAppointment,
  deleteAppointment,
};