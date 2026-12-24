/**
 * Prescriptions Module
 * - Prescription + FollowUp schemas/models
 * - Repositories for database operations
 * - Services for business logic
 * - Controllers for request handling
 * - Routes for API endpoints
 */

// Schema
export { Prescription } from "./prescription.schema.js";
export { FollowUp } from "./followUp/followUp.schema.js";

// Repository
export {
  createPrescription,
  findAllPrescriptions,
  countPrescriptions,
  findPrescriptionHistoryByPatientId,
  findPrescriptionById,
} from "./prescription.repository.js";

// Service
export {
  createNewPrescription,
  getAllPrescriptions,
  getPatientPrescriptionHistory,
  getPrescriptionById,
  updatePrescriptionById,
  removePrescription,
} from "./prescription.service.js";

// Routes
export { prescriptionRoutes } from "./prescription.routes.js";
