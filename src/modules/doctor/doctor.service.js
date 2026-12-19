
import crypto from "node:crypto";
import mongoose from "mongoose";

import { ApiError } from "../../utils/apiError.js";

import { WEEK_DAYS } from "./doctor.constants.js";

import {
  findUserById,
} from "../users/user.repository.js";

import {
  createDoctor as saveDoctor,
  findDoctorById,
  findDoctorByPublicId,
  findDoctorByUserId,
  findDoctorByRegistrationNumber,
  findAllDoctors,
  countDoctors,
  updateDoctor as updateDoctorRecord,
  updateDoctorStatus as updateDoctorStatusRecord,
} from "./doctor.repository.js";

function normalizeConsultationFee(consultationFee) {
  const isSpecialFeeEnabled = Boolean(
    consultationFee?.isSpecialFeeEnabled
  );

  const normalFee = Number(consultationFee?.normalFee);
  const specialFee = Number(consultationFee?.specialFee);

  return {
    normalFee: Number.isFinite(normalFee) ? normalFee : 0,
    isSpecialFeeEnabled,
    specialFee:
      isSpecialFeeEnabled && Number.isFinite(specialFee)
        ? specialFee
        : null,
  };
}

function normalizeWeeklyAvailability(entries) {
  if (!Array.isArray(entries)) {
    return [];
  }

  const seenDays = new Set();
  const normalized = [];

  for (const entry of entries) {
    const day =
      typeof entry?.day === "string"
        ? entry.day.trim().toLowerCase()
        : "";

    if (
      !WEEK_DAYS.includes(day) ||
      seenDays.has(day) ||
      !entry?.startTime ||
      !entry?.endTime
    ) {
      continue;
    }

    seenDays.add(day);

    normalized.push({
      day,
      isAvailable: entry.isAvailable !== false,
      startTime: entry.startTime,
      endTime: entry.endTime,
    });
  }

  return normalized.sort(
    (first, second) =>
      WEEK_DAYS.indexOf(first.day) - WEEK_DAYS.indexOf(second.day)
  );
}

function createDoctorPublicId() {
  return `doc_${crypto.randomUUID()}`;
}

async function resolveDoctorByIdentifier(doctorId) {
  const byPublicId = await findDoctorByPublicId(doctorId);
  if (byPublicId) {
    return byPublicId;
  }

  const byMongoId = mongoose.isValidObjectId(doctorId)
    ? await findDoctorById(doctorId)
    : null;
  if (!byMongoId) {
    return null;
  }

  // Backfill opaque publicId for legacy records so URLs don't expose Mongo IDs.
  if (!byMongoId.publicId) {
    await updateDoctorRecord(byMongoId._id, { publicId: createDoctorPublicId() });
    return findDoctorById(byMongoId._id);
  }

  return byMongoId;
}

// Create Doctor
async function createDoctor(doctorData, currentUserId) {
  const {
    userId,
    registrationNumber,
    qualification,
    specialization,
    phoneNumber,
    signatureUrl,
    consultationFee,
    weeklyAvailability,
  } = doctorData;

  // 1. Check whether User exists
  const user = await findUserById(userId);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // 2. Check whether User is active
  if (!user.isActive) {
    throw new ApiError(
      400,
      "Cannot create a Doctor profile for an inactive User"
    );
  }

  // 3. Check whether User has Doctor role
  if (user.roleId?.roleName !== "Doctor") {
    throw new ApiError(
      400,
      "Selected User does not have the Doctor role"
    );
  }

  // 4. Check whether Doctor profile already exists
  const existingDoctor = await findDoctorByUserId(userId);

  if (existingDoctor) {
    throw new ApiError(
      409,
      "Doctor profile already exists for this User"
    );
  }

  // 5. Normalize registration number
  const normalizedRegistrationNumber =
    registrationNumber.trim().toUpperCase();

  // 6. Check duplicate registration number
  const registrationExists =
    await findDoctorByRegistrationNumber(
      normalizedRegistrationNumber
    );

  if (registrationExists) {
    throw new ApiError(
      409,
      "Registration number already exists"
    );
  }

  // 7. Create Doctor profile (publicId is the opaque URL identifier)
  const doctor = await saveDoctor({
    publicId: createDoctorPublicId(),
    userId,
    registrationNumber: normalizedRegistrationNumber,
    qualification: qualification.trim(),
    specialization: specialization.trim(),
    phoneNumber: phoneNumber?.trim() || null,
    signatureUrl: signatureUrl?.trim() || null,
    consultationFee: normalizeConsultationFee(consultationFee),
    weeklyAvailability: normalizeWeeklyAvailability(weeklyAvailability),
    isActive: true,
    createdBy: currentUserId,
  });

  // 8. Return populated Doctor information
  return findDoctorById(doctor._id);
}


// Get all Doctors
async function getAllDoctors(query) {
  const page = Math.max(Number(query.page) || 1, 1);

  const limit = Math.min(
    Math.max(Number(query.limit) || 10, 1),
    100
  );

  const skip = (page - 1) * limit;

  const filter = {};

  // Filter by active status
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true";
  }

  // Filter by specialization
  if (query.specialization?.trim()) {
    filter.specialization = {
      $regex: query.specialization.trim(),
      $options: "i",
    };
  }

  // Search doctor-specific fields and linked user name/email.
  if (query.search?.trim()) {
    const search = query.search.trim();
    const regex = { $regex: search, $options: "i" };

    const { User } = await import("../users/user.schema.js");
    const matchedUsers = await User.find({
      $or: [{ fullName: regex }, { email: regex }],
    })
      .select("_id")
      .lean();
    const matchedUserIds = matchedUsers.map((user) => user._id);

    filter.$or = [
      { registrationNumber: regex },
      { qualification: regex },
      { specialization: regex },
      { phoneNumber: regex },
      ...(matchedUserIds.length > 0 ? [{ userId: { $in: matchedUserIds } }] : []),
    ];
  }

  const [doctors, filteredTotalDoctors, activeDoctors, totalDoctorsOverall] =
    await Promise.all([
      findAllDoctors({
        filter,
        skip,
        limit,
        sort: { createdAt: -1 },
      }),

      countDoctors(filter),
      countDoctors({ isActive: true }),
      countDoctors({}),
    ]);

  return {
    doctors,
    pagination: {
      totalDoctors: filteredTotalDoctors,
      currentPage: page,
      totalPages: Math.ceil(filteredTotalDoctors / limit),
      limit,
    },
    // Global totals for cards; independent of search/filter/page.
    summary: {
      totalDoctors: totalDoctorsOverall,
      activeDoctors,
      inactiveDoctors: Math.max(totalDoctorsOverall - activeDoctors, 0),
    },
  };
}


// Get Doctor by ID (publicId preferred; Mongo _id supported for backward compat)
async function getDoctorById(doctorId) {
  const doctor = await resolveDoctorByIdentifier(doctorId);

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return doctor;
}


// Update Doctor details
async function updateDoctor(doctorId, updateData, currentUserId) {
  // 1. Check whether Doctor exists
  const existingDoctor = await resolveDoctorByIdentifier(doctorId);

  if (!existingDoctor) {
    throw new ApiError(404, "Doctor not found");
  }

  // 2. Prepare permitted updates
  const allowedUpdates = {};

  if (updateData.registrationNumber !== undefined) {
    const registrationNumber =
      updateData.registrationNumber.trim().toUpperCase();

    if (
      registrationNumber !== existingDoctor.registrationNumber
    ) {
      const registrationExists =
        await findDoctorByRegistrationNumber(registrationNumber);

      if (registrationExists) {
        throw new ApiError(
          409,
          "Registration number already exists"
        );
      }
    }

    allowedUpdates.registrationNumber = registrationNumber;
  }

  if (updateData.qualification !== undefined) {
    allowedUpdates.qualification =
      updateData.qualification.trim();
  }

  if (updateData.specialization !== undefined) {
    allowedUpdates.specialization =
      updateData.specialization.trim();
  }

  if (updateData.phoneNumber !== undefined) {
    allowedUpdates.phoneNumber =
      updateData.phoneNumber?.trim() || null;
  }

  if (updateData.signatureUrl !== undefined) {
    allowedUpdates.signatureUrl =
      updateData.signatureUrl?.trim() || null;
  }

  if (updateData.consultationFee !== undefined) {
    allowedUpdates.consultationFee =
      normalizeConsultationFee(updateData.consultationFee);
  }

  if (updateData.weeklyAvailability !== undefined) {
    allowedUpdates.weeklyAvailability =
      normalizeWeeklyAvailability(updateData.weeklyAvailability);
  }

  if (Object.keys(allowedUpdates).length === 0) {
    throw new ApiError(
      400,
      "No valid fields provided for update"
    );
  }

  // 3. Track who updated the profile
  allowedUpdates.updatedBy = currentUserId;

  // 4. Update Doctor
  const updatedDoctor = await updateDoctorRecord(
    existingDoctor._id,
    allowedUpdates
  );

  if (!updatedDoctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return updatedDoctor;
}


// Activate / Deactivate Doctor
async function updateDoctorStatus(
  doctorId,
  isActive,
  currentUserId
) {
  // 1. Check whether Doctor exists
  const existingDoctor = await resolveDoctorByIdentifier(doctorId);

  if (!existingDoctor) {
    throw new ApiError(404, "Doctor not found");
  }

  // 2. Update Doctor status only
  const updatedDoctor = await updateDoctorStatusRecord(
    existingDoctor._id,
    isActive,
    currentUserId
  );

  return updatedDoctor;
}

export {
  createDoctor,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
  updateDoctorStatus,
};
