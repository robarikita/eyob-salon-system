import { Request, Response, NextFunction } from "express";
import { ReviewService } from "./review.service";
import { createReviewSchema, listReviewsQuerySchema } from "./review.schema";
import { UnauthorizedError } from "../../errors/AppError";

export class ReviewController {
  static async createReview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const input = createReviewSchema.parse(req.body);
      const review = await ReviewService.createReview(req.user.id, input);
      res.status(201).json({
        status: "success",
        data: { review },
      });
    } catch (error) {
      next(error);
    }
  }

  static async listReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = listReviewsQuerySchema.parse(req.query);
      const result = await ReviewService.listReviews(query);
      res.status(200).json({
        status: "success",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const branchId = typeof req.query.branchId === "string" ? req.query.branchId : undefined;
      const summary = await ReviewService.getSummary(req.user, branchId);
      res.status(200).json({
        status: "success",
        data: summary,
      });
    } catch (error) {
      next(error);
    }
  }
}

