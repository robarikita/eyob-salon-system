import { Router } from "express";
import { LoyaltyController } from "./loyalty.controller";
import { authenticate, authorize } from "../../middleware/auth";

const router = Router();

router.use(authenticate);

// Smart Waitlist
router.post("/waitlist", LoyaltyController.joinWaitlist);
router.get("/waitlist/my", LoyaltyController.getMyWaitlist);
router.delete("/waitlist/:id", LoyaltyController.cancelWaitlist);

// VIP Loyalty & Gift Vouchers
router.get("/summary", LoyaltyController.getSummary);
router.post("/vouchers/validate", LoyaltyController.validateVoucher);
router.post("/vouchers/purchase", LoyaltyController.purchaseVoucher);

// Admin Voucher Management
router.get("/admin/vouchers", authorize("OWNER", "BRANCH_ADMIN"), LoyaltyController.listAdminVouchers);
router.post("/admin/vouchers", authorize("OWNER", "BRANCH_ADMIN"), LoyaltyController.createAdminVoucher);

export default router;

