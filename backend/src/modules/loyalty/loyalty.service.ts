import crypto from "crypto";
import prisma from "../../utils/prisma";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../errors/AppError";
import { NotificationService } from "../notification/notification.service";
import { EmailService } from "../../services/email.service";
import { env } from "../../config/env";

export type VipTier = "Pearl" | "Gold" | "Royal Diamond";

export function getVipTier(points: number): {
  tier: VipTier;
  nextTier: VipTier | null;
  pointsToNext: number;
} {
  if (points >= 200) {
    return { tier: "Royal Diamond", nextTier: null, pointsToNext: 0 };
  }
  if (points >= 50) {
    return { tier: "Gold", nextTier: "Royal Diamond", pointsToNext: 200 - points };
  }
  return { tier: "Pearl", nextTier: "Gold", pointsToNext: 50 - points };
}

export class LoyaltyService {
  // ---------------- SMART WAITLIST ----------------

  static async joinWaitlist(
    userId: string,
    input: {
      branchId: string;
      serviceId: string;
      preferredEmployeeId?: string | null;
      targetDate: string;
      preferredWindow?: string;
    }
  ) {
    const existing = await prisma.waitlistEntry.findFirst({
      where: {
        userId,
        branchId: input.branchId,
        serviceId: input.serviceId,
        targetDate: input.targetDate,
        status: { in: ["WAITING", "NOTIFIED"] },
      },
    });
    if (existing) {
      return existing;
    }

    return prisma.waitlistEntry.create({
      data: {
        userId,
        branchId: input.branchId,
        serviceId: input.serviceId,
        preferredEmployeeId: input.preferredEmployeeId || null,
        targetDate: input.targetDate,
        preferredWindow: input.preferredWindow || "ANY",
        status: "WAITING",
      },
      include: {
        branch: { select: { id: true, name: true } },
        service: { select: { id: true, name: true, amharicName: true } },
      },
    });
  }

  static async getMyWaitlist(userId: string) {
    return prisma.waitlistEntry.findMany({
      where: { userId, status: { in: ["WAITING", "NOTIFIED"] } },
      orderBy: [{ targetDate: "asc" }, { createdAt: "desc" }],
      include: {
        branch: { select: { id: true, name: true } },
        service: { select: { id: true, name: true, amharicName: true } },
      },
    });
  }

  static async cancelWaitlistEntry(id: string, userId: string) {
    const entry = await prisma.waitlistEntry.findUnique({ where: { id } });
    if (!entry) throw new NotFoundError("Waitlist entry not found");
    if (entry.userId !== userId) throw new ForbiddenError("Forbidden");

    return prisma.waitlistEntry.update({
      where: { id },
      data: { status: "CANCELLED" },
    });
  }

  static async notifyWaitlistForCancellation(branchId: string, startTime: Date) {
    const addisDate = new Date(startTime.getTime() + 3 * 3600000);
    const targetDate = addisDate.toISOString().split("T")[0];

    const waitingEntries = await prisma.waitlistEntry.findMany({
      where: {
        branchId,
        targetDate,
        status: "WAITING",
      },
      include: {
        user: { select: { id: true, firstName: true, email: true } },
        branch: { select: { id: true, name: true } },
        service: { select: { id: true, name: true } },
      },
      take: 10,
    });

    if (waitingEntries.length === 0) return;

    const baseUrl = (env.FRONTEND_URL || "https://eyob-salon-system.vercel.app").replace(/\/+$/, "");

    for (const entry of waitingEntries) {
      await prisma.waitlistEntry.update({
        where: { id: entry.id },
        data: { status: "NOTIFIED", notifiedAt: new Date() },
      });

      const bookLink = `/book?branchId=${encodeURIComponent(entry.branchId)}&serviceId=${encodeURIComponent(entry.serviceId)}`;

      NotificationService.createNotification({
        userId: entry.userId,
        branchId: entry.branchId,
        title: "Slot Opened! / ክፍት ሰዓት ተገኝቷል",
        message: `A slot opened on ${entry.targetDate} for ${entry.service.name} at ${entry.branch.name}. Book now before it's taken!`,
        type: "WAITLIST_OPENING",
        link: bookLink,
      }).catch(() => {});

      if (entry.user?.email) {
        const html = `
          <div style="background:#0E0B09;color:#FAF7F2;padding:28px;font-family:Arial,sans-serif;">
            <div style="max-width:560px;margin:0 auto;background:#181412;border:1px solid #2C2724;border-radius:16px;padding:24px;">
              <h2 style="color:#D4AF37;margin-top:0;">A Salon Slot Just Opened! / ክፍት ሰዓት ተገኝቷል</h2>
              <p style="color:#D6D3D1;font-size:14px;">
                Hello ${entry.user.firstName || "Guest"},<br/>
                A reservation slot opened on <strong>${entry.targetDate}</strong> for <strong>${entry.service.name}</strong> at <strong>${entry.branch.name}</strong>.
              </p>
              <a href="${baseUrl}${bookLink}" style="display:inline-block;margin-top:16px;padding:12px 24px;background:#D4AF37;color:#0E0B09;font-weight:700;text-decoration:none;border-radius:999px;font-size:13px;">
                Book This Slot Now / አሁኑኑ ይያዙ
              </a>
            </div>
          </div>`;
        EmailService.sendEmail(
          entry.user.email,
          `Slot Opened for ${entry.service.name} (${entry.targetDate})`,
          html
        ).catch(() => {});
      }
    }
  }

  // ---------------- VIP LOYALTY & GIFT VOUCHERS ----------------

  static async awardPointsForCompletedBooking(
    bookingId: string,
    userId: string,
    totalAmount: number
  ) {
    const pointsEarned = Math.floor(Number(totalAmount || 0) / 100);
    if (pointsEarned <= 0) return;

    const existing = await prisma.loyaltyTransaction.findFirst({
      where: { bookingId, type: "EARNED_BOOKING" },
    });
    if (existing) return;

    await prisma.$transaction([
      prisma.loyaltyTransaction.create({
        data: {
          userId,
          bookingId,
          points: pointsEarned,
          type: "EARNED_BOOKING",
          description: `Earned ${pointsEarned} VIP points from completed visit`,
        },
      }),
      prisma.user.update({
        where: { id: userId },
        data: { loyaltyPoints: { increment: pointsEarned } },
      }),
    ]);
  }

  static async getSummary(userId: string) {
    const [user, transactions, vouchers, waitlist] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, firstName: true, lastName: true, email: true, loyaltyPoints: true },
      }),
      prisma.loyaltyTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.giftVoucher.findMany({
        where: {
          OR: [
            { purchasedByUserId: userId },
            ...(userId ? [] : []),
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      LoyaltyService.getMyWaitlist(userId),
    ]);

    let receivedVouchers: any[] = [];
    if (user?.email) {
      receivedVouchers = await prisma.giftVoucher.findMany({
        where: {
          recipientEmail: { equals: user.email, mode: "insensitive" },
          purchasedByUserId: { not: userId },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
    }

    const points = user?.loyaltyPoints ?? 0;
    const tierInfo = getVipTier(points);

    return {
      loyaltyPoints: points,
      ...tierInfo,
      etbValue: points * 10,
      transactions,
      vouchers: [...vouchers, ...receivedVouchers],
      waitlist,
    };
  }

  static async validateVoucher(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) throw new BadRequestError("Voucher code is required");

    const voucher = await prisma.giftVoucher.findUnique({ where: { code } });
    if (!voucher || !voucher.isActive) {
      throw new NotFoundError("Invalid or inactive gift voucher code");
    }
    if (voucher.expiresAt && voucher.expiresAt < new Date()) {
      throw new BadRequestError("This gift voucher has expired");
    }
    if (Number(voucher.remainingBalance) <= 0) {
      throw new BadRequestError("This gift voucher has zero remaining balance");
    }

    return voucher;
  }

  static async generateUniqueVoucherCode(): Promise<string> {
    for (let i = 0; i < 10; i++) {
      const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
      const candidate = `EYOB-GIFT-${rand}`;
      const exists = await prisma.giftVoucher.findUnique({ where: { code: candidate } });
      if (!exists) return candidate;
    }
    return `EYOB-GIFT-${Date.now().toString().slice(-4)}`;
  }

  static async purchaseVoucher(
    userId: string,
    input: {
      title?: string;
      amount: number;
      recipientName?: string;
      recipientEmail?: string;
      personalMessage?: string;
    }
  ) {
    if (input.amount < 100 || input.amount > 100000) {
      throw new BadRequestError("Voucher amount must be between 100 and 100,000 ETB");
    }

    const code = await LoyaltyService.generateUniqueVoucherCode();
    const voucher = await prisma.giftVoucher.create({
      data: {
        code,
        title: input.title?.trim() || "Eyob Luxury Gift Voucher",
        initialAmount: input.amount,
        remainingBalance: input.amount,
        purchasedByUserId: userId,
        recipientName: input.recipientName?.trim() || null,
        recipientEmail: input.recipientEmail?.trim().toLowerCase() || null,
        personalMessage: input.personalMessage?.trim() || null,
        isActive: true,
        expiresAt: new Date(Date.now() + 365 * 86400000),
      },
    });

    if (voucher.recipientEmail) {
      const html = `
        <div style="background:#0E0B09;color:#FAF7F2;padding:28px;font-family:Arial,sans-serif;">
          <div style="max-width:560px;margin:0 auto;background:#181412;border:1px solid #D4AF37;border-radius:16px;padding:24px;text-align:center;">
            <h2 style="color:#D4AF37;margin-top:0;">You Received an Eyob Salon Gift Voucher!</h2>
            <p style="color:#D6D3D1;font-size:14px;">
              ${voucher.recipientName ? `Dear ${voucher.recipientName},` : "Hello,"}<br/>
              ${voucher.personalMessage ? `<em>"${voucher.personalMessage}"</em><br/><br/>` : ""}
              Value: <strong>${Number(voucher.initialAmount).toLocaleString()} ETB</strong>
            </p>
            <div style="margin:20px 0;padding:12px;background:#0E0B09;border:1px dashed #D4AF37;border-radius:12px;font-family:monospace;font-size:20px;font-weight:700;color:#D4AF37;">
              ${voucher.code}
            </div>
            <p style="font-size:12px;color:#A8A29E;">Apply this code during booking checkout at Eyob Women Beauty Salon.</p>
          </div>
        </div>`;
      EmailService.sendEmail(
        voucher.recipientEmail,
        `Your Eyob Salon Gift Voucher (${voucher.code})`,
        html
      ).catch(() => {});
    }

    return voucher;
  }

  static async listAdminVouchers() {
    return prisma.giftVoucher.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        purchasedByUser: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });
  }

  static async createAdminVoucher(input: {
    code?: string;
    title: string;
    amount: number;
    recipientName?: string;
    recipientEmail?: string;
    expiresDays?: number;
  }) {
    const code = input.code?.trim().toUpperCase() || (await LoyaltyService.generateUniqueVoucherCode());
    const existing = await prisma.giftVoucher.findUnique({ where: { code } });
    if (existing) throw new BadRequestError("Voucher code already exists");

    return prisma.giftVoucher.create({
      data: {
        code,
        title: input.title.trim(),
        initialAmount: input.amount,
        remainingBalance: input.amount,
        recipientName: input.recipientName?.trim() || null,
        recipientEmail: input.recipientEmail?.trim().toLowerCase() || null,
        isActive: true,
        expiresAt: input.expiresDays
          ? new Date(Date.now() + input.expiresDays * 86400000)
          : new Date(Date.now() + 365 * 86400000),
      },
    });
  }
}

