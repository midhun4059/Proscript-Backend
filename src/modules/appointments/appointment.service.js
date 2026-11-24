import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import {
  createAppointment as saveAppointment,
  findAllAppointments,
  countAppointments,
  findAppointmentById as fetchAppointmentById,
  findActivePatient,
  findActiveDoctor,
  countPatientAppointments,
  countAppointmentsByPatients,
  findPatientIdsBySearch,
  updateAppointment as updateAppointmentRecord,
  findAppointmentDocument,
  findPreviousPatientAppointment,
} from "./appointment.repository.js";

import {
  appointmentTypes,
  appointmentStatuses,
  slotReservingStatuses,
} from "./appointment.schema.js";

const IST_OFFSET = "+05:30";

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
  } = data;

  if (!appointmentTypes.includes(appointmentType)) {
    throw new ApiError(400, "Invalid appointment type");
  }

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
          severityRating: null,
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
      throw new ApiError(
        409,
        "Doctor already has an appointment at this date and time"
      );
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

  const filter = {};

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

  // Search by patient name, code or phone number.
  if (query.search?.trim()) {
    const patientIds = await findPatientIdsBySearch(
      query.search.trim()
    );

    filter.patientId = {
      $in: patientIds,
    };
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
  const appointment = await fetchAppointmentById(appointmentId);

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
  const allowedFields = [
    "patientId",
    "doctorId",
    "appointmentDate",
    "appointmentTime",
    "appointmentType",
    "disease",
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

  const session = await mongoose.startSession();

  let updatedAppointment;

  try {
    await session.withTransaction(async () => {
      const existingAppointment = await findAppointmentDocument(
        appointmentId,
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

      if (data.appointmentType !== undefined) {
        updateData.appointmentType = data.appointmentType;
      }

      if (data.disease !== undefined) {
        updateData.disease = data.disease;
      }

      updateData.updatedBy = currentUserId;

      updatedAppointment = await updateAppointmentRecord(
        appointmentId,
        updateData,
        session
      );
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "Doctor already has an appointment at this date and time"
      );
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

  const appointment = await findAppointmentDocument(
    appointmentId
  );

  if (!appointment) {
    throw new ApiError(404, "Appointment not found");
  }

  const updatedAppointment = await updateAppointmentRecord(
    appointmentId,
    {
      appointmentStatus,
      reservesSlot: shouldReserveSlot(appointmentStatus),
      updatedBy: currentUserId,
    }
  );

  return getAppointmentById(updatedAppointment._id);
}

export {
  createNewAppointment,
  getAllAppointments,
  getAppointmentById,
  updateAppointmentById,
  changeAppointmentStatus,
};