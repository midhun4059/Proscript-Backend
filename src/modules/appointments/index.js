// Schema
export { Appointment } from "./appointment.schema.js";

// Repository
export {
  createAppointment,
  findAllAppointments,
  countAppointments,
  findAppointmentById,
} from "./appointment.repository.js";

// Service
export {
  createNewAppointment,
  getAllAppointments,
  getAppointmentById,
  updateAppointmentById,
  changeAppointmentStatus,
} from "./appointment.service.js";

// Routes
export { appointmentRoutes } from "./appointment.routes.js";
