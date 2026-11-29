import { BookingStatus } from "@prisma/client";
import prisma from "../../utils/prisma";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../errors/AppError";
import { NotificationService } from "../notification/notification.service";
import { EmailService } from "../../services/email.service";
import { CurrentUser } from "./booking.service";

const DEFAULT_PAYMENT_ACCOUNTS = [
  {
    provider: "CBE",
    accountName: "Eyob Women Beauty Salon",
    accountNumber: "1000458923107",
    instructions: "Transfer the exact deposit amount via CBE Mobile Banking or branch and enter the FT reference number.",
    instructionsAm: "ትክክለኛውን የቅድሚያ ክፍያ መጠን በCBE ሞባይል ባንኪንግ ያስተላልፉና የFT ማጣቀሻ ቁጥሩን ያስገቡ።",
    isActive: true,
    sortOrder: 1,
  },
  {
    provider: "TELEBIRR",
    accountName: "Eyob Women Beauty Salon",
    accountNumber: "0911234567",
    instructions: "Send the deposit via Telebirr to our merchant/account number and upload the confirmation screenshot.",
    instructionsAm: "ቅድሚያ ክፍያውን በቴሌብር ወደ ቁጥራችን ይላኩና የማረጋገጫ ስክሪንሾት ይጫኑ።",
    isActive: true,
    sortOrder: 2,
  },
  {
    provider: "AWASH",
    accountName: "Eyob Women Beauty Salon",
    accountNumber: "0132048891200",
    instructions: "Transfer via AwashBirr or Awash Bank and upload your receipt screenshot with transaction reference.",
    instructionsAm: "በአዋሽ ባንክ / AwashBirr ያስተላልፉና የደረሰኝ ስክሪንሾት ከማጣቀሻ ቁጥር ጋር ይጫኑ።",
    isActive: true,
    sortOrder: 3,
  },
];

export class DepositPaymentService {
  static async ensureDefaultAccounts() {
    const count = await prisma.salonPaymentAccount.count();
    if (count === 0) {
      await prisma.salonPaymentAccount.createMany({
        data: DEFAULT_PAYMENT_ACCOUNTS,
        skipDuplicates: true,
      });
    }
  }

  static async getPaymentAccounts(includeInactive = false) {
    await DepositPaymentService.ensureDefaultAccounts();
    return prisma.salonPaymentAccount.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { sortOrder: "asc" },
    });
  }

  static async upsertPaymentAccount(input: {
    provider: "CBE" | "TELEBIRR" | "AWASH";
    accountName: string;
    accountNumber: string;
    instructions?: string | null;
    instructionsAm?: string | null;
    isActive?: boolean;
  }) {
    await DepositPaymentService.ensureDefaultAccounts();
    const sortOrder =
      input.provider === "CBE" ? 1 : input.provider === "TELEBIRR" ? 2 : 3;

    return prisma.salonPaymentAccount.upsert({
      where: { provider: input.provider },
      update: {
        accountName: input.accountName,
        accountNumber: input.accountNumber,
        instructions: input.instructions ?? undefined,
        instructionsAm: input.instructionsAm ?? undefined,
        isActive: input.isActive ?? true,
      },
      create: {
        provider: input.provider,
        accountName: input.accountName,
        accountNumber: input.accountNumber,
        instructions: input.instructions || null,
        instructionsAm: input.instructionsAm || null,
        isActive: input.isActive ?? true,
        sortOrder,
      },
    });
  }

  static async submitReceipt(
    bookingIdOrRef: string,
    currentUser: CurrentUser,
    input: {
      paymentMethod: string;
      transactionReference: string;
      receiptImageUrl: string;
    }
  ) {
    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id: bookingIdOrRef }, { bookingNumber: bookingIdOrRef }],
      },
      include: {
        customer: { select: { firstName: true, lastName: true } },
        branch: { select: { id: true, name: true } },
      },
    });

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    if (
      currentUser.role === "CUSTOMER" &&
      booking.customerId !== currentUser.id
    ) {
      throw new ForbiddenError("You do not have permission to submit a receipt for this booking.");
    }

    if (
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.EXPIRED
    ) {
      throw new BadRequestError("Cannot submit payment receipt for a cancelled or expired booking.");
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentMethod: input.paymentMethod,
        transactionReference: input.transactionReference,
        receiptImageUrl: input.receiptImageUrl,
        receiptSubmittedAt: new Date(),
        paymentStatus: "RECEIPT_SUBMITTED",
        receiptRejectionReason: null,
      },
      include: {
        branch: { select: { id: true, name: true, slug: true } },
        items: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            service: { select: { id: true, name: true, amharicName: true } },
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });

    const guestName = `${booking.customer?.firstName || ""} ${booking.customer?.lastName || ""}`.trim() || "Customer";
    NotificationService.createNotification({
      branchId: booking.branchId,
      title: `Deposit Receipt: ${booking.bookingNumber}`,
      message: `${guestName} submitted a ${input.paymentMethod} receipt (Ref: ${input.transactionReference}) for ${Number(booking.depositRequired).toLocaleString()} ETB.`,
      type: "PAYMENT_RECEIPT",
      link: "/admin/receipts",
    }).catch(() => {});

    return updated;
  }

  static async listAdminReceipts(
    currentUser: CurrentUser,
    statusFilter?: string,
    branchIdFilter?: string
  ) {
    const where: any = {};

    if (currentUser.role === "BRANCH_ADMIN" && currentUser.branchId) {
      where.branchId = currentUser.branchId;
    } else if (branchIdFilter && branchIdFilter !== "all") {
      where.branchId = branchIdFilter;
    }

    if (statusFilter && statusFilter !== "ALL") {
      where.paymentStatus = statusFilter;
    } else {
      where.paymentStatus = {
        in: ["RECEIPT_SUBMITTED", "VERIFIED", "REJECTED", "PENDING"],
      };
      where.OR = [
        { receiptImageUrl: { not: null } },
        { paymentStatus: { in: ["RECEIPT_SUBMITTED", "VERIFIED", "REJECTED"] } },
        { depositRequired: { gt: 0 } },
      ];
    }

    return prisma.booking.findMany({
      where,
      orderBy: [
        { receiptSubmittedAt: "desc" },
        { createdAt: "desc" },
      ],
      take: 100,
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, phone: true, email: true },
        },
        branch: {
          select: { id: true, name: true, slug: true },
        },
        items: {
          orderBy: { sequenceOrder: "asc" },
          include: {
            service: { select: { id: true, name: true, amharicName: true } },
            employee: { select: { id: true, firstName: true, lastName: true } },
          },
        },
      },
    });
  }

  static async verifyReceipt(
    bookingId: string,
    currentUser: CurrentUser,
    input: { action: "APPROVE" | "REJECT"; reason?: string }
  ) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundError("Booking not found");
    }

    if (
      currentUser.role === "BRANCH_ADMIN" &&
      currentUser.branchId &&
      booking.branchId !== currentUser.branchId
    ) {
      throw new ForbiddenError("Forbidden: branch access denied");
    }

    if (input.action === "APPROVE") {
      const depositAmt = Number(booking.depositRequired || 0);
      const totalAmt = Number(booking.totalAmount || 0);
      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          paymentStatus: "VERIFIED",
          status: BookingStatus.CONFIRMED,
          depositPaid: depositAmt,
          balanceDue: Math.max(0, totalAmt - depositAmt),
          receiptVerifiedBy: currentUser.id,
          receiptVerifiedAt: new Date(),
          receiptRejectionReason: null,
          reservationExpires: null,
        },
        include: {
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
          branch: { select: { id: true, name: true, slug: true } },
        },
      });

      NotificationService.createNotification({
        userId: updated.customerId,
        branchId: updated.branchId,
        title: `Deposit Approved: #${updated.bookingNumber}`,
        message: `Your deposit of ${depositAmt.toLocaleString()} ETB has been verified. Your appointment is confirmed!`,
        type: "PAYMENT_VERIFIED",
        link: `/book/confirmation/${updated.bookingNumber}`,
      }).catch(() => {});

      if (updated.customer?.email) {
        EmailService.sendReceiptStatusEmail(updated.customer.email, updated, true).catch(() => {});
      }

      return updated;
    }

    const reasonText =
      input.reason?.trim() ||
      "Receipt could not be verified. Please upload a clear screenshot and valid transaction reference.";

    const rejected = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        paymentStatus: "REJECTED",
        receiptVerifiedBy: currentUser.id,
        receiptVerifiedAt: new Date(),
        receiptRejectionReason: reasonText,
      },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, phone: true, email: true },
        },
        branch: { select: { id: true, name: true, slug: true } },
      },
    });

    NotificationService.createNotification({
      userId: rejected.customerId,
      branchId: rejected.branchId,
      title: `Receipt Rejected: #${rejected.bookingNumber}`,
      message: `Please re-upload your deposit receipt. Reason: ${reasonText}`,
      type: "PAYMENT_REJECTED",
      link: `/book/payment/${rejected.id}`,
    }).catch(() => {});

    if (rejected.customer?.email) {
      EmailService.sendReceiptStatusEmail(rejected.customer.email, rejected, false, reasonText).catch(() => {});
    }

    return rejected;
  }
}

