
import { ApiError } from "../../utils/apiError.js";

import {
  findUserById,
} from "../users/user.repository.js";

import {
  createDoctor as saveDoctor,
  findDoctorById,
  findDoctorByUserId,
  findDoctorByRegistrationNumber,
  findAllDoctors,
  countDoctors,
  updateDoctor as updateDoctorRecord,
  updateDoctorStatus as updateDoctorStatusRecord,
} from "./doctor.repository.js";

// Create Doctor
async function createDoctor(doctorData, currentUserId) {
  const {
    userId,
    registrationNumber,
    qualification,
    specialization,
    phoneNumber,
    signatureUrl,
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

  // 7. Create Doctor profile
  const doctor = await saveDoctor({
    userId,
    registrationNumber: normalizedRegistrationNumber,
    qualification: qualification.trim(),
    specialization: specialization.trim(),
    phoneNumber: phoneNumber?.trim() || null,
    signatureUrl: signatureUrl?.trim() || null,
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

  // Search doctor-specific fields
  if (query.search?.trim()) {
    const search = query.search.trim();

    filter.$or = [
      {
        registrationNumber: {
          $regex: search,
          $options: "i",
        },
      },
      {
        qualification: {
          $regex: search,
          $options: "i",
        },
      },
      {
        specialization: {
          $regex: search,
          $options: "i",
        },
      },
      {
        phoneNumber: {
          $regex: search,
          $options: "i",
        },
      },
    ];
  }

  const [doctors, totalDoctors] = await Promise.all([
    findAllDoctors({
      filter,
      skip,
      limit,
      sort: { createdAt: -1 },
    }),

    countDoctors(filter),
  ]);

  return {
    doctors,
    pagination: {
      totalDoctors,
      currentPage: page,
      totalPages: Math.ceil(totalDoctors / limit),
      limit,
    },
  };
}


// Get Doctor by ID
async function getDoctorById(doctorId) {
  const doctor = await findDoctorById(doctorId);

  if (!doctor) {
    throw new ApiError(404, "Doctor not found");
  }

  return doctor;
}


// Update Doctor details
async function updateDoctor(doctorId, updateData, currentUserId) {
  // 1. Check whether Doctor exists
  const existingDoctor = await findDoctorById(doctorId);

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
    doctorId,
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
  const existingDoctor = await findDoctorById(doctorId);

  if (!existingDoctor) {
    throw new ApiError(404, "Doctor not found");
  }

  // 2. Update Doctor status only
  const updatedDoctor = await updateDoctorStatusRecord(
    doctorId,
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
