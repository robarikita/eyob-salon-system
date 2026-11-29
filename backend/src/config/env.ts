import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const DEV_FALLBACK_JWT_SECRET = "eyob-salon-dev-jwt-secret-key";

const envSchema = z.object({
  PORT: z.string().default("3000"),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default(process.env.VERCEL ? "production" : "development"),
  DATABASE_URL: z.string().default(""),
  JWT_SECRET: z.string().default(DEV_FALLBACK_JWT_SECRET),
  CHAPA_SECRET_KEY: z.string().default(""),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  GOOGLE_CLIENT_ID: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.string().default("587"),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  EMAIL_FROM: z.string().default("Eyob Women Beauty Salon <noreply@eyobsalon.com>"),
  FRONTEND_URL: z.string().default("https://eyob-salon-system.vercel.app"),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.warn("⚠️ Environment validation warning:", _env.error.format());
}

export const env = _env.success
  ? _env.data
  : {
      PORT: process.env.PORT || "3000",
      NODE_ENV:
        (process.env.NODE_ENV as "development" | "production" | "test") ||
        (process.env.VERCEL ? "production" : "development"),
      DATABASE_URL: process.env.DATABASE_URL || "",
      JWT_SECRET: process.env.JWT_SECRET || DEV_FALLBACK_JWT_SECRET,
      CHAPA_SECRET_KEY: process.env.CHAPA_SECRET_KEY || "",
      CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || "",
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || "",
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
      RESEND_API_KEY: process.env.RESEND_API_KEY || "",
      SMTP_HOST: process.env.SMTP_HOST || "",
      SMTP_PORT: process.env.SMTP_PORT || "587",
      SMTP_USER: process.env.SMTP_USER || "",
      SMTP_PASS: process.env.SMTP_PASS || "",
      EMAIL_FROM: process.env.EMAIL_FROM || "Eyob Women Beauty Salon <noreply@eyobsalon.com>",
      FRONTEND_URL: process.env.FRONTEND_URL || "https://eyob-salon-system.vercel.app",
    };

if (env.NODE_ENV === "production") {
  if (!env.JWT_SECRET || env.JWT_SECRET === DEV_FALLBACK_JWT_SECRET || env.JWT_SECRET.length < 16) {
    throw new Error("FATAL: Production JWT_SECRET must be set to a strong secret (>= 16 chars) and cannot use the dev fallback.");
  }
  if (!env.DATABASE_URL) {
    throw new Error("FATAL: Production DATABASE_URL must be configured.");
  }
}
