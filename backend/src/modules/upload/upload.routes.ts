import { Router } from "express";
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

const router = Router();

router.post(
  "/image",
  authenticate,
  authorize("OWNER", "BRANCH_ADMIN"),
  upload.single("image"),
  UploadController.uploadImage
);

export default router;
