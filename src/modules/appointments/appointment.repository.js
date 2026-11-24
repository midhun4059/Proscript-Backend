import mongoose from "mongoose";

import { Appointment } from "./appointment.schema.js";
import { Patient } from "../patient/patient.schema.js";
import { Doctor } from "../doctor/doctor.schema.js";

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
      "patientCode fullName age gender phoneNumber"
    )
    .populate({
      path: "doctorId",
      select: "registrationNumber qualification specialization userId",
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
  return Appointment.findById(appointmentId)
    .populate(
      "patientId",
      "patientCode fullName age gender phoneNumber"
    )
    .populate({
      path: "doctorId",
      select: "registrationNumber qualification specialization userId",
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
  return Appointment.countDocuments({ patientId });
}

// Count appointments for multiple patients.
// Used to calculate existingPatient without an individual query per row.
async function countAppointmentsByPatients(patientIds) {
  if (!patientIds.length) return new Map();

  const results = await Appointment.aggregate([
    {
      $match: {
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

// Search patient IDs for appointment search
function findPatientIdsBySearch(search) {
  return Patient.find({
    isDeleted: false,
    $or: [
      { fullName: { $regex: search, $options: "i" } },
      { patientCode: { $regex: search, $options: "i" } },
      { phoneNumber: { $regex: search, $options: "i" } },
    ],
  }).distinct("_id");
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
  return Appointment.findById(appointmentId).session(
    session || null
  );
}

// Get appointments for a particular patient, excluding an appointment if needed.
function findPreviousPatientAppointment(
  patientId,
  excludeAppointmentId
) {
  const filter = { patientId };

  if (excludeAppointmentId) {
    filter._id = { $ne: excludeAppointmentId };
  }

  return Appointment.exists(filter);
}

export {
  createAppointment,
  findAllAppointments,
  countAppointments,
  findAppointmentById,
  findActivePatient,
  findActiveDoctor,
  countPatientAppointments,
  countAppointmentsByPatients,
  findPatientIdsBySearch,
  updateAppointment,
  findAppointmentDocument,
  findPreviousPatientAppointment,
};