import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../../config/env";
import { AppError, UnauthorizedError } from "../../errors/AppError";
import { logger } from "../../utils/logger";

export class UploadController {
  private static async handleCloudinaryUpload(
    req: Request,
    res: Response,
    next: NextFunction,
    folder: string,
    defaultFilename: string
  ): Promise<void> {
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

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = crypto
        .createHash("sha1")
        .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const formData = new FormData();
      const fileBlob = new Blob([new Uint8Array(req.file.buffer)], {
        type: req.file.mimetype || "image/jpeg",
      });
      formData.append("file", fileBlob, req.file.originalname || defaultFilename);
      formData.append("folder", folder);
      formData.append("api_key", apiKey);
      formData.append("timestamp", timestamp);
      formData.append("signature", signature);

      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        headers: {
          "User-Agent": "EyobSalonBackend/1.0",
        },
        body: formData,
      });

      const rawText = await response.text();
      let parsed: any = null;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }

      if (!response.ok || !parsed?.secure_url) {
        logger.error(
          {
            status: response.status,
            body: rawText.slice(0, 500),
            cloudName,
            folder,
          },
          "Cloudinary signed REST upload failed"
        );
        const detail = parsed?.error?.message || rawText.slice(0, 150) || "Unknown upload error";
        const errStatus = response.status === 400 || response.status === 401 ? 400 : 502;
        throw new AppError(`Cloudinary upload failed (${response.status}): ${detail}`, errStatus);
      }

      res.status(200).json({
        status: "success",
        url: parsed.secure_url,
        publicId: parsed.public_id,
        data: {
          url: parsed.secure_url,
          publicId: parsed.public_id,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    return UploadController.handleCloudinaryUpload(
      req,
      res,
      next,
      "eyob-salon/services",
      "service-image.jpg"
    );
  }

  static async uploadReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    return UploadController.handleCloudinaryUpload(
      req,
      res,
      next,
      "eyob-salon/receipts",
      "deposit-receipt.jpg"
    );
  }
}
