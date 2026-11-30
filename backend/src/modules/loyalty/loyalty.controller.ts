import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { LoyaltyService } from "./loyalty.service";

const joinWaitlistSchema = z.object({
  branchId: z.string().uuid(),
  serviceId: z.string().min(1),
  preferredEmployeeId: z.string().uuid().optional().nullable(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  preferredWindow: z.enum(["MORNING", "AFTERNOON", "ANY"]).optional(),
});

const purchaseVoucherSchema = z.object({
  title: z.string().max(120).optional(),
  amount: z.number().min(100).max(100000),
  recipientName: z.string().max(120).optional(),
  recipientEmail: z.string().email().optional().or(z.literal("")),
  personalMessage: z.string().max(500).optional(),
});

const adminCreateVoucherSchema = z.object({
  code: z.string().max(40).optional(),
  title: z.string().min(2).max(120),
  amount: z.number().min(50).max(100000),
  recipientName: z.string().max(120).optional(),
  recipientEmail: z.string().email().optional().or(z.literal("")),
  expiresDays: z.number().int().min(1).max(1095).optional(),
});

export class LoyaltyController {
  static async joinWaitlist(req: Request, res: Response, next: NextFunction) {
    try {
      const data = joinWaitlistSchema.parse(req.body);
      const entry = await LoyaltyService.joinWaitlist(req.user!.id, data);
      res.status(201).json({ status: "success", data: { entry } });
    } catch (error) {
      next(error);
    }
  }

  static async getMyWaitlist(req: Request, res: Response, next: NextFunction) {
    try {
      const entries = await LoyaltyService.getMyWaitlist(req.user!.id);
      res.status(200).json({ status: "success", data: { entries } });
    } catch (error) {
      next(error);
    }
  }

  static async cancelWaitlist(req: Request, res: Response, next: NextFunction) {
    try {
      const entry = await LoyaltyService.cancelWaitlistEntry(req.params.id as string, req.user!.id);
      res.status(200).json({ status: "success", data: { entry } });
    } catch (error) {
      next(error);
    }
  }

  static async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await LoyaltyService.getSummary(req.user!.id);
      res.status(200).json({ status: "success", data: summary });
    } catch (error) {
      next(error);
    }
  }

  static async validateVoucher(req: Request, res: Response, next: NextFunction) {
    try {
      const { code } = z.object({ code: z.string().min(1) }).parse(req.body);
      const voucher = await LoyaltyService.validateVoucher(code);
      res.status(200).json({ status: "success", data: { voucher } });
    } catch (error) {
      next(error);
    }
  }

  static async purchaseVoucher(req: Request, res: Response, next: NextFunction) {
    try {
      const data = purchaseVoucherSchema.parse(req.body);
      const voucher = await LoyaltyService.purchaseVoucher(req.user!.id, {
        ...data,
        recipientEmail: data.recipientEmail || undefined,
      });
      res.status(201).json({ status: "success", data: { voucher } });
    } catch (error) {
      next(error);
    }
  }

  static async listAdminVouchers(_req: Request, res: Response, next: NextFunction) {
    try {
      const vouchers = await LoyaltyService.listAdminVouchers();
      res.status(200).json({ status: "success", data: { vouchers } });
    } catch (error) {
      next(error);
    }
  }

  static async createAdminVoucher(req: Request, res: Response, next: NextFunction) {
    try {
      const data = adminCreateVoucherSchema.parse(req.body);
      const voucher = await LoyaltyService.createAdminVoucher({
        ...data,
        recipientEmail: data.recipientEmail || undefined,
      });
      res.status(201).json({ status: "success", data: { voucher } });
    } catch (error) {
      next(error);
    }
  }
}

