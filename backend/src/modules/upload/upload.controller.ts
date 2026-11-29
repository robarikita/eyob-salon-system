import { Request, Response, NextFunction } from "express";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env";
import { AppError, UnauthorizedError } from "../../errors/AppError";
import { logger } from "../../utils/logger";

export class UploadController {
  static async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }

      const cloudName = (env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME)?.trim();
      const apiKey = (env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY)?.trim();
      const apiSecret = (env.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET)?.trim();

      if (!cloudName || !apiKey || !apiSecret) {
        res.status(503).json({
          status: "error",
          message: "Cloudinary image upload is not configured on this server.",
        });
        return;
      }

      if (!req.file || !req.file.buffer) {
        res.status(400).json({
          status: "error",
          message: "No image file provided. Accepted formats: JPEG, PNG, WEBP.",
        });
        return;
      }

      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });

      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: "eyob-salon/services",
            transformation: [
              { width: 1000, height: 750, crop: "limit", quality: "auto", fetch_format: "auto" },
            ],
          },
          (error, uploadResult) => {
            if (error || !uploadResult) {
              const rawErr = error as any;
              const detail =
                rawErr?.message ||
                rawErr?.error?.message ||
                (rawErr ? JSON.stringify(rawErr) : "Unknown upload error");
              const httpCode = rawErr?.http_code;
              const status = httpCode === 400 || httpCode === 401 ? 400 : 502;
              logger.error({ error: rawErr, httpCode }, "Cloudinary upload failed");
              reject(new AppError(`Cloudinary upload error: ${detail}`, status));
              return;
            }
            resolve({
              secure_url: uploadResult.secure_url,
              public_id: uploadResult.public_id,
            });
          }
        );

        uploadStream.end(req.file!.buffer);
      });

      res.status(200).json({
        status: "success",
        url: result.secure_url,
        publicId: result.public_id,
        data: {
          url: result.secure_url,
          publicId: result.public_id,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
