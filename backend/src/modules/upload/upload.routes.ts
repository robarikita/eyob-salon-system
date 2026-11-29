import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import { UploadController } from "./upload.controller";
import { authenticate, authorize } from "../../middleware/auth";
import { BadRequestError } from "../../errors/AppError";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new BadRequestError("Invalid image format. Allowed types: JPEG, PNG, WEBP."), false);
    }
  },
});

const handleImageUploadMiddleware = (req: Request, res: Response, next: NextFunction) => {
  upload.single("image")(req, res, (err: any) => {
    if (!err) {
      return next();
    }
    if (err instanceof (multer as any).MulterError || err?.name === "MulterError") {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(new BadRequestError("Image exceeds 5MB limit."));
      }
      return next(new BadRequestError(err.message || "File upload error."));
    }
    return next(err);
  });
};

const router = Router();

router.post(
  "/image",
  authenticate,
  authorize("OWNER", "BRANCH_ADMIN"),
  handleImageUploadMiddleware,
  UploadController.uploadImage
);

router.post(
  "/receipt",
  authenticate,
  authorize("CUSTOMER", "OWNER", "BRANCH_ADMIN"),
  handleImageUploadMiddleware,
  UploadController.uploadReceipt
);

export default router;
