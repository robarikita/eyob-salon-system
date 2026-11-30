import express from "express";
import helmet from "helmet";
import cors from "cors";
import pinoHttp from "pino-http";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/auth.routes";
import branchRoutes from "./modules/branch/branch.routes";
import employeeRoutes from "./modules/employee/employee.routes";
import serviceRoutes from "./modules/service/service.routes";
import {
  customerBookingRouter,
  staffAppointmentRouter,
  adminAppointmentRouter,
} from "./modules/booking/booking.routes";
import adminRoutes from "./modules/admin/admin.routes";
import customerRoutes from "./modules/customer/customer.routes";
import notificationRoutes from "./modules/notification/notification.routes";
import uploadRoutes from "./modules/upload/upload.routes";
import reviewRoutes from "./modules/review/review.routes";
import loyaltyRoutes from "./modules/loyalty/loyalty.routes";
import consultationRoutes from "./modules/consultation/consultation.routes";

const app = express();
app.set("trust proxy", 1);

// Middleware
app.use(helmet());

const allowedOrigins = new Set<string>([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
if (env.CORS_ORIGIN) {
  env.CORS_ORIGIN.split(",").forEach((o) => {
    const trimmed = o.trim();
    if (trimmed) allowedOrigins.add(trimmed);
  });
}
if (process.env.FRONTEND_URL) {
  process.env.FRONTEND_URL.split(",").forEach((o) => {
    const trimmed = o.trim();
    if (trimmed) allowedOrigins.add(trimmed);
  });
}
if (process.env.VERCEL_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

const isAllowedOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "eyob-salon-system.vercel.app" ||
        (parsed.hostname.startsWith("eyob-salon-system-") &&
          parsed.hostname.endsWith(".vercel.app")))
    );
  } catch {
    return false;
  }
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(pinoHttp({ logger }));

// Health Check
const healthHandler = (_req: express.Request, res: express.Response) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
};
app.get("/health", healthHandler);
app.get("/api/v1/health", healthHandler);

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/branches", branchRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/services", serviceRoutes);
app.use("/api/v1/bookings", customerBookingRouter);
app.use("/api/v1/staff", staffAppointmentRouter);
app.use("/api/v1/admin/appointments", adminAppointmentRouter);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/customers", customerRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/loyalty", loyaltyRoutes);
app.use("/api/v1/consultation", consultationRoutes);

// Error Handler
app.use(errorHandler);

export default app;
