import pino from "pino";
import { env } from "../config/env";

const usePrettyTransport = env.NODE_ENV === "development" && !process.env.VERCEL;

export const logger = pino({
  level: env.NODE_ENV === "development" ? "debug" : "info",
  transport: usePrettyTransport
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
        },
      }
    : undefined,
});
