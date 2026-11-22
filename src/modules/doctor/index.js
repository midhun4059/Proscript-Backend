
/**
 * Doctor Management Module
 */

// Schema
export { Doctor } from "./doctor.schema.js";

// Repository
export {
  createDoctor as createDoctorRepository,
  findDoctorById,
  findDoctorByUserId,
  findDoctorByRegistrationNumber,
  findAllDoctors,
  countDoctors,
  updateDoctor as updateDoctorRepository,
  updateDoctorStatus as updateDoctorStatusRepository,
} from "./doctor.repository.js";

// Service
export {
  createDoctor,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
  updateDoctorStatus,
} from "./doctor.service.js";

// Routes
export { doctorRouter } from "./doctor.routes.js";
