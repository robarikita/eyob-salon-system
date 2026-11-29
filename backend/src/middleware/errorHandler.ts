import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError";
import { logger } from "../utils/logger";

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof ZodError || err?.name === "ZodError") {
    const zodErr = err as ZodError;
    const message =
      zodErr.issues?.map((i) => i.message).join("; ") || "Validation error";
    res.status(400).json({
      status: "error",
      message,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: "error",
      message: err.message,
    });
    return;
  }

  // Unhandled errors
  logger.error(err, "Unhandled exception");
  res.status(500).json({
    status: "error",
    message: "Internal Server Error",
  });
};
