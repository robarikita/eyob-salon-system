import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ConsultationService } from "./consultation.service";

const recommendSchema = z.object({
  hairType: z.string().min(1).default("Natural / Curly"),
  hairConcern: z.string().min(1).default("Hydration & Shine"),
  skinType: z.string().min(1).default("Normal / Combination"),
  skinGoal: z.string().min(1).default("Radiance & Glow"),
  occasion: z.enum(["EVERYDAY", "BRIDAL", "EVENT", "RECOVERY"]).default("EVERYDAY"),
  budgetTier: z.enum(["ESSENTIAL", "SIGNATURE", "ROYAL"]).default("SIGNATURE"),
  notes: z.string().max(500).optional(),
});

export class ConsultationController {
  static async recommend(req: Request, res: Response, next: NextFunction) {
    try {
      const data = recommendSchema.parse(req.body);
      const result = await ConsultationService.recommend(data);
      res.status(200).json({ status: "success", data: result });
    } catch (error) {
      next(error);
    }
  }
}

