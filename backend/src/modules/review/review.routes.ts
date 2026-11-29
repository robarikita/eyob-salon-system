import { Router } from "express";
import { ReviewController } from "./review.controller";
import { authenticate, authorize } from "../../middleware/auth";

const router = Router();

router.get("/", ReviewController.listReviews);
router.get("/summary", authenticate, authorize("OWNER", "BRANCH_ADMIN"), ReviewController.getSummary);
router.post("/", authenticate, authorize("CUSTOMER"), ReviewController.createReview);

export default router;

