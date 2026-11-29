import { z } from "zod";

export const createReviewSchema = z.object({
  bookingItemId: z.string().uuid("Invalid booking item ID"),
  rating: z.number().int().min(1, "Rating must be at least 1").max(5, "Rating cannot exceed 5"),
  comment: z.string().trim().max(1000, "Comment cannot exceed 1000 characters").optional(),
});

export const listReviewsQuerySchema = z.object({
  branchId: z.string().optional(),
  serviceId: z.string().optional(),
  employeeId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

