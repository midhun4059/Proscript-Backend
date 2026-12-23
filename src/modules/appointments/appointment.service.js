import crypto from "node:crypto";
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  createAppointment as saveAppointment,
  findAllAppointments,
  countAppointments,
  findAppointmentById as fetchAppointmentById,
  findAppointmentByPublicId as fetchAppointmentByPublicId,
  findActivePatient,
  findActiveDoctor,
  countPatientAppointments,
  countAppointmentsByPatients,
  findPatientIdsBySearch,
  findDoctorIdsBySearch,
  updateAppointment as updateAppointmentRecord,
  findAppointmentDocument,
  findConflictingAppointment,
  findPreviousPatientAppointment,
  deleteAppointment as deleteAppointmentRecord,
} from "./appointment.repository.js";

import {
  appointmentTypes,
  appointmentStatuses,
  slotReservingStatuses,
} from "./appointment.schema.js";

const IST_OFFSET = "+05:30";

const DOCTOR_SLOT_CONFLICT_MESSAGE =
  "Doctor already has an appointment scheduled at this date and time. Please select another time slot.";

// Convert separately supplied date and time into an IST Date.
function createAppointmentDateTime(date, time) {
  const dateTime = new Date(
    `${date}T${time}:00${IST_OFFSET}`
  );

  if (Number.isNaN(dateTime.getTime())) {
    throw new ApiError(400, "Invalid appointment date or time");
  }

  return dateTime;
}

// Determine whether the appointment occupies a doctor's slot.
function shouldReserveSlot(status) {
  return slotReservingStatuses.includes(status);
}

function normalizeSeverityRating(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const rating = Number(value);

  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    throw new ApiError(
      400,
      "Severity rating must be between 1 and 10"
    );
  }

  return rating;
}

// Explicit check gives a clear 409 before the unique index is hit. The index
// still protects against concurrent bookings.
async function assertNoDoctorSlotConflict({
  doctorId,
  appointmentDateTime,
  reservesSlot,
  excludeAppointmentId,
  session,
}) {
  if (!reservesSlot) return;

  const conflict = await findConflictingAppointment(
    doctorId,
    appointmentDateTime,
    excludeAppointmentId,
    session
  );

  if (conflict) {
    throw new ApiError(409, DOCTOR_SLOT_CONFLICT_MESSAGE);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createAppointmentPublicId() {
  return `apt_${crypto.randomUUID()}`;
}

// Resolve a URL identifier: opaque publicId first, Mongo _id accepted for
// backward compatibility. Legacy records are backfilled with a publicId.
async function resolveAppointmentByIdentifier(identifier) {
  const value = typeof identifier === "string" ? identifier.trim() : "";

  if (!value) {
    return null;
  }

  const byPublicId = await fetchAppointmentByPublicId(value);
  if (byPublicId) {
    return byPublicId;
  }

  if (!mongoose.isValidObjectId(value)) {
    return null;
  }

  const byMongoId = await fetchAppointmentById(value);
  if (!byMongoId) {
    return null;
  }

  if (!byMongoId.publicId) {
    await updateAppointmentRecord(byMongoId._id, {
      publicId: createAppointmentPublicId(),
    });
    return fetchAppointmentById(byMongoId._id);
  }

  return byMongoId;
}

// Validate patient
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

// Validate doctor and associated user
async function validateDoctor(doctorId, session) {
  const doctor = await findActiveDoctor(doctorId, session);

  if (!doctor) {
    throw new ApiError(
      404,
      "Doctor not found or doctor profile is inactive"
    );
  }

  if (!doctor.userId || doctor.userId.isActive !== true) {
    throw new ApiError(
      400,
      "Doctor's user account is inactive"
    );
  }

  return doctor;
}

// Create appointment
async function createNewAppointment(data, currentUserId) {
  const {
    patientId,
    doctorId,
    appointmentDate,
    appointmentTime,
    appointmentType = "New Appointment",
    disease = "",
    severityRating,
  } = data;

  if (!appointmentTypes.includes(appointmentType)) {
    throw new ApiError(400, "Invalid appointment type");
  }

  const normalizedSeverityRating =
    normalizeSeverityRating(severityRating);

  const appointmentDateTime = createAppointmentDateTime(
    appointmentDate,
    appointmentTime
  );

  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      await validatePatient(patientId, session);
      await validateDoctor(doctorId, session);

      await assertNoDoctorSlotConflict({
        doctorId,
        appointmentDateTime,
        reservesSlot: true,
        session,
      });

      // Check whether the patient has had any previous appointment.
      const previousCount = await countPatientAppointments(
        patientId
      );

      const appointment = await saveAppointment(
        {
          patientId,
          doctorId,
          appointmentDateTime,
          appointmentType,
          appointmentStatus: "Scheduled",
          disease,
          severityRating: normalizedSeverityRating,
          reservesSlot: true,
          createdBy: currentUserId,
        },
        session
      );

      result = {
        appointment,
        existingPatient: previousCount > 0,
      };
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, DOCTOR_SLOT_CONFLICT_MESSAGE);
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return result;
}

// Get all appointments
async function getAllAppointments(query) {
  const page = Math.max(Number(query.page) || 1, 1);

  const limit = Math.min(
    Math.max(Number(query.limit) || 10, 1),
    100
  );

  const skip = (page - 1) * limit;

  const filter = {
    isDeleted: { $ne: true },
  };

  if (query.appointmentStatus) {
    if (!appointmentStatuses.includes(query.appointmentStatus)) {
      throw new ApiError(400, "Invalid appointment status");
    }

    filter.appointmentStatus = query.appointmentStatus;
  }

  if (query.appointmentType) {
    if (!appointmentTypes.includes(query.appointmentType)) {
      throw new ApiError(400, "Invalid appointment type");
    }

    filter.appointmentType = query.appointmentType;
  }

  if (query.severity) {
    const severityRanges = {
      mild: { $gte: 1, $lte: 3 },
      moderate: { $gte: 4, $lte: 7 },
      severe: { $gte: 8, $lte: 10 },
    };

    if (!severityRanges[query.severity]) {
      throw new ApiError(400, "Invalid severity filter");
    }

    filter.severityRating = severityRanges[query.severity];
  }

  if (query.doctorId) {
    filter.doctorId = query.doctorId;
  }

  if (query.patientId) {
    filter.patientId = query.patientId;
  }

  // Filter appointments by a particular IST calendar date.
  if (query.appointmentDate) {
    const start = createAppointmentDateTime(
      query.appointmentDate,
      "00:00"
    );

    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    filter.appointmentDateTime = {
      $gte: start,
      $lt: end,
    };
  }

  // Search by patient/doctor name, code/phone/registration, symptoms,
  // appointment type, or status.
  if (query.search?.trim()) {
    const searchPattern = escapeRegex(query.search.trim());
    const [patientIds, doctorIds] = await Promise.all([
      findPatientIdsBySearch(searchPattern),
      findDoctorIdsBySearch(searchPattern),
    ]);

    filter.$or = [
      { patientId: { $in: patientIds } },
      { doctorId: { $in: doctorIds } },
      { disease: { $regex: searchPattern, $options: "i" } },
      { appointmentType: { $regex: searchPattern, $options: "i" } },
      { appointmentStatus: { $regex: searchPattern, $options: "i" } },
    ];
  }

  const [appointments, totalAppointments] = await Promise.all([
    findAllAppointments({
      filter,
      skip,
      limit,
    }),
    countAppointments(filter),
  ]);

  // Calculate existingPatient for all returned appointments
  // using one grouped query instead of one query per appointment.
  const patientIds = [
    ...new Set(
      appointments
        .filter((item) => item.patientId)
        .map((item) => item.patientId._id.toString())
    ),
  ];

  const appointmentCounts = await countAppointmentsByPatients(
    patientIds
  );

  const appointmentsWithExistingPatient = appointments.map(
    (appointment) => ({
      ...appointment,
      existingPatient:
        (appointmentCounts.get(
          appointment.patientId?._id.toString()
        ) || 0) > 1,
    })
  );

  return {
    appointments: appointmentsWithExistingPatient,
    pagination: {
      totalAppointments,
      currentPage: page,
      totalPages: Math.ceil(totalAppointments / limit),
      limit,
    },
  };
}

// Get appointment by ID
async function getAppointmentById(appointmentId) {
  const appointment = await resolveAppointmentByIdentifier(appointmentId);

  if (!appointment) {
    throw new ApiError(404, "Appointment not found");
  }

  const previousAppointment = await findPreviousPatientAppointment(
    appointment.patientId._id,
    appointment._id
  );

  return {
    ...appointment,
    existingPatient: Boolean(previousAppointment),
  };
}

// Update appointment details
async function updateAppointmentById(
  appointmentId,
  data,
  currentUserId
) {
  const resolvedAppointment = await resolveAppointmentByIdentifier(
    appointmentId
  );

  if (!resolvedAppointment) {
    throw new ApiError(404, "Appointment not found");
  }

  const appointmentRecordId = resolvedAppointment._id;

  const allowedFields = [
    "patientId",
    "doctorId",
    "appointmentDate",
    "appointmentTime",
    "appointmentType",
    "disease",
    "severityRating",
  ];

  const hasValidField = allowedFields.some(
    (field) => data[field] !== undefined
  );

  if (!hasValidField) {
    throw new ApiError(
      400,
      "Please provide at least one valid field to update"
    );
  }

  if (
    data.appointmentType !== undefined &&
    !appointmentTypes.includes(data.appointmentType)
  ) {
    throw new ApiError(400, "Invalid appointment type");
  }

  if (
    (data.appointmentDate !== undefined &&
      data.appointmentTime === undefined) ||
    (data.appointmentDate === undefined &&
      data.appointmentTime !== undefined)
  ) {
    throw new ApiError(
      400,
      "Appointment date and time must be provided together"
    );
  }

  const normalizedSeverityRating = Object.prototype.hasOwnProperty.call(
    data,
    "severityRating"
  )
    ? normalizeSeverityRating(data.severityRating)
    : undefined;

  const session = await mongoose.startSession();

  let updatedAppointment;

  try {
    await session.withTransaction(async () => {
      const existingAppointment = await findAppointmentDocument(
        appointmentRecordId,
        session
      );

      if (!existingAppointment) {
        throw new ApiError(404, "Appointment not found");
      }

      const updateData = {};

      if (data.patientId !== undefined) {
        await validatePatient(data.patientId, session);
        updateData.patientId = data.patientId;
      }

      if (data.doctorId !== undefined) {
        await validateDoctor(data.doctorId, session);
        updateData.doctorId = data.doctorId;
      }

      if (data.appointmentDate !== undefined) {
        updateData.appointmentDateTime =
          createAppointmentDateTime(
            data.appointmentDate,
            data.appointmentTime
          );
      }

      // The current appointment may keep its slot; another active appointment
      // at the same doctor/date/time must still be rejected.
      await assertNoDoctorSlotConflict({
        doctorId: data.doctorId ?? existingAppointment.doctorId,
        appointmentDateTime:
          updateData.appointmentDateTime ??
          existingAppointment.appointmentDateTime,
        reservesSlot: existingAppointment.reservesSlot,
        excludeAppointmentId: appointmentRecordId,
        session,
      });

      if (data.appointmentType !== undefined) {
        updateData.appointmentType = data.appointmentType;
      }

      if (data.disease !== undefined) {
        updateData.disease = data.disease;
      }

      if (normalizedSeverityRating !== undefined) {
        updateData.severityRating = normalizedSeverityRating;
      }

      updateData.updatedBy = currentUserId;

      updatedAppointment = await updateAppointmentRecord(
        appointmentRecordId,
        updateData,
        session
      );
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, DOCTOR_SLOT_CONFLICT_MESSAGE);
    }

    throw error;
  } finally {
    await session.endSession();
  }

  return getAppointmentById(updatedAppointment._id);
}

// Change appointment status
async function changeAppointmentStatus(
  appointmentId,
  appointmentStatus,
  currentUserId
) {
  if (!appointmentStatuses.includes(appointmentStatus)) {
    throw new ApiError(400, "Invalid appointment status");
  }

  const resolvedAppointment = await resolveAppointmentByIdentifier(
    appointmentId
  );

  if (!resolvedAppointment) {
    throw new ApiError(404, "Appointment not found");
  }

  const appointmentRecordId = resolvedAppointment._id;

  const appointment = await findAppointmentDocument(
    appointmentRecordId
  );

  if (!appointment) {
    throw new ApiError(404, "Appointment not found");
  }

  await assertNoDoctorSlotConflict({
    doctorId: appointment.doctorId,
    appointmentDateTime: appointment.appointmentDateTime,
    reservesSlot: shouldReserveSlot(appointmentStatus),
    excludeAppointmentId: appointmentRecordId,
  });

  let updatedAppointment;

  try {
    updatedAppointment = await updateAppointmentRecord(
      appointmentRecordId,
      {
        appointmentStatus,
        reservesSlot: shouldReserveSlot(appointmentStatus),
        updatedBy: currentUserId,
      }
    );
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, DOCTOR_SLOT_CONFLICT_MESSAGE);
    }

    throw error;
  }

  return getAppointmentById(updatedAppointment._id);
}

// DELETE APPOINTMENT (SOFT DELETE)
async function removeAppointment(appointmentId, deletedBy) {
  const resolvedAppointment = await resolveAppointmentByIdentifier(
    appointmentId
  );

  if (!resolvedAppointment) {
    throw new ApiError(404, "Appointment not found");
  }

  const deletedAppointment = await deleteAppointmentRecord(
    resolvedAppointment._id,
    deletedBy
  );

  return {
    appointmentId: deletedAppointment._id,
    publicId: deletedAppointment.publicId,
    deletedAt: deletedAppointment.deletedAt,
  };
}

export {
  createNewAppointment,
  getAllAppointments,
  getAppointmentById,
  updateAppointmentById,
  changeAppointmentStatus,
  removeAppointment,
};