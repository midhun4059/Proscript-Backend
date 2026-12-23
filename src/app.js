import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { userRouter } from "./modules/users/user.routes.js";
import { menuRouter } from "./modules/menu/index.js";
import { roleRouter } from "./modules/roles/index.js";
import {patientRoutes } from "./modules/patient/patient.routes.js";
import { doctorRouter } from "./modules/doctor/doctor.routes.js";
import { appointmentRoutes } from "./modules/appointments/appointment.routes.js";
import { stockItemRoutes } from "./modules/stock/stock-item/stock-item.routes.js";
import { stockBatchRoutes } from "./modules/stock/stock-batches/stock-batch.routes.js";
import medicineRoutes from "./modules/medicines/medicine.routes.js";
 import packageRoutes from "./modules/packages/package.routes.js";
import { permissionRouter } from "./modules/permissions/permission.routes.js";
import { prescriptionRoutes } from "./modules/prescriptions/prescription.routes.js";
import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

const app = express();

// API responses are authenticated and user-specific. Disable ETag-based
// revalidation and browser caching so a cached 304/empty body can never be
// reused for another request or another signed-in account.
app.set("etag", false);

app.use(helmet());
app.use(
  cors({
    origin: env.corsOrigin === "*" ? true : env.corsOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

app.get("/health", (request, response) => {
  response.json({
    success: true,
    message: "OK",
    data: { uptime: process.uptime() },
  });
});

app.use("/api", (request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Pragma", "no-cache");
  response.setHeader("Expires", "0");
  next();
});

app.use("/api/auth", authRouter);
app.use("/api/users", userRouter);
app.use("/api/menus", menuRouter);
app.use("/api/roles", roleRouter);
app.use("/api/permissions", permissionRouter);
app.use("/api/patients", patientRoutes);
app.use("/api/doctors", doctorRouter);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/stock-items", stockItemRoutes);
app.use("/api/stock-batches", stockBatchRoutes);
app.use("/api/medicines", medicineRoutes);
 app.use("/api/packages", packageRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
