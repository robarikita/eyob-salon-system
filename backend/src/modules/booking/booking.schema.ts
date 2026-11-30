import { z } from "zod";

export const availabilityQuerySchema = z.object({
  branchId: z.string().uuid("Invalid branchId UUID"),
  serviceId: z.string().min(1, "Service ID is required"),
  employeeId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  timeZone: z.string().optional(),
});

export const bookingItemInputSchema = z.object({
  serviceId: z.string().min(1, "Service ID is required"),
  employeeId: z.string().uuid("Invalid employeeId UUID").optional().nullable(),
  startTime: z.string().datetime({ message: "Invalid ISO startTime" }),
  sequenceOrder: z.number().int().min(0).optional(),
});

export const createBookingSchema = z
  .object({
    branchId: z.string().uuid("Invalid branchId UUID"),
    serviceId: z.string().min(1, "Service ID is required").optional(),
    employeeId: z.string().uuid("Invalid employeeId UUID").optional().nullable(),
    startTime: z.string().datetime({ message: "Invalid ISO startTime" }).optional(),
    items: z.array(bookingItemInputSchema).min(1).optional(),
    notes: z.string().max(1000).optional(),
    voucherCode: z.string().trim().max(40).optional(),
    redeemPoints: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => (data.items && data.items.length > 0) || Boolean(data.serviceId && data.startTime),
    { message: "Either multi-service items or single service details are required." }
  );

export const multiServiceAvailabilitySchema = z.object({
  branchId: z.string().uuid("Invalid branchId UUID"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  services: z
    .array(
      z.object({
        serviceId: z.string().min(1, "Service ID is required"),
        preferredEmployeeId: z.string().uuid().optional().nullable(),
      })
    )
    .min(1, "At least one service is required"),
  requireSameSpecialist: z.boolean().optional(),
  timeZone: z.string().optional(),
});

export const cancelBookingSchema = z.object({
  reason: z.string().max(500).optional(),
  cancellationReason: z.string().max(500).optional(),
  refundDetermination: z.enum(["FULL_REFUND", "PARTIAL_REFUND", "FORFEITED", "CREDIT_VOUCHER", "NONE"]).optional(),
  refundAmount: z.number().nonnegative().optional(),
});

export const reassignSpecialistSchema = z.object({
  bookingItemId: z.string().uuid().optional(),
  newEmployeeId: z.string().uuid({ message: "Valid specialist ID is required" }),
  newStartTime: z.string().datetime({ message: "Invalid ISO newStartTime" }).optional(),
});

export const rescheduleBookingSchema = z.object({
  newStartTime: z.string().datetime({ message: "Invalid ISO newStartTime" }),
  employeeId: z.string().uuid().optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum([
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "REJECTED",
    "CANCELLED",
    "NO_SHOW",
  ]),
  reason: z.string().max(500).optional(),
});

export const staffExceptionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  isWorking: z.boolean(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:mm").optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:mm").optional(),
  reason: z.string().max(500).optional(),
});

export const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export const submitReceiptSchema = z.object({
  paymentMethod: z.enum(["CBE", "TELEBIRR", "AWASH", "CASH_AT_SALON"]),
  transactionReference: z.string().trim().min(2, "Transaction reference is required").max(120),
  receiptImageUrl: z.string().url("Valid receipt image URL is required"),
});

export const verifyReceiptSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(500).optional(),
});

export const upsertPaymentAccountSchema = z.object({
  provider: z.enum(["CBE", "TELEBIRR", "AWASH"]),
  accountName: z.string().trim().min(2, "Account name is required").max(120),
  accountNumber: z.string().trim().min(4, "Account number is required").max(60),
  instructions: z.string().trim().max(500).optional().nullable(),
  instructionsAm: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type BookingItemInput = z.infer<typeof bookingItemInputSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type MultiServiceAvailabilityInput = z.infer<typeof multiServiceAvailabilitySchema>;
export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;
export type RescheduleBookingInput = z.infer<typeof rescheduleBookingSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type StaffExceptionInput = z.infer<typeof staffExceptionSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

