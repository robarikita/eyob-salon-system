import { Router } from "express";
import { ConsultationController } from "./consultation.controller";

const router = Router();

router.post("/recommend", ConsultationController.recommend);

export default router;

