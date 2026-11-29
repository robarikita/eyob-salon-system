import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default("3000"),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default(process.env.VERCEL ? "production" : "development"),
  DATABASE_URL: z.string().default(""),
  JWT_SECRET: z.string().default("eyob-salon-dev-jwt-secret-key"),
  CHAPA_SECRET_KEY: z.string().default(""),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.warn("⚠️ Environment validation warning:", _env.error.format());
}

export const env = _env.success
  ? _env.data
  : {
      PORT: process.env.PORT || "3000",
      NODE_ENV: (process.env.NODE_ENV as "development" | "production" | "test") || (process.env.VERCEL ? "production" : "development"),
      DATABASE_URL: process.env.DATABASE_URL || "",
      JWT_SECRET: process.env.JWT_SECRET || "eyob-salon-dev-jwt-secret-key",
      CHAPA_SECRET_KEY: process.env.CHAPA_SECRET_KEY || "",
      CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:5173",
    };
