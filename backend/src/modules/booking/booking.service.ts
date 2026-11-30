import prisma from "../../utils/prisma";
import {
  NotFoundError,
  ValidationError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
} from "../../errors/AppError";
import { BookingStatus, UserRole } from "@prisma/client";
import { ServiceRitualService } from "../service/service.service";
import { EmployeeService } from "../employee/employee.service";
import { NotificationService } from "../notification/notification.service";
import { EmailService } from "../../services/email.service";
import { LoyaltyService } from "../loyalty/loyalty.service";
import { AvailabilityService } from "./availability.service";
import {
  MultiServiceSchedulingService,
  MultiServiceChainParams,
} from "./multiServiceScheduling.service";
import {
  AvailabilityQuery,
  CreateBookingInput,
  RescheduleBookingInput,
  StaffExceptionInput,
  CreateReviewInput,
} from "./booking.schema";

export const VALID_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ["CONFIRMED", "CANCELLED", "EXPIRED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED", "NO_SHOW"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
  EXPIRED: [],
};

export interface CurrentUser {
  id: string;
  role: UserRole;
  branchId: string | null;
  email?: string;
  phoneNumber?: string;
}

export class BookingService {
  /**
   * Generate human-readable booking number (e.g. EYB-10245)
   */
  static async generateBookingNumber(tx?: any): Promise<string> {
    const client = tx || prisma;
    let unique = false;
    let candidate = "";
    while (!unique) {
      const num = Math.floor(10000 + Math.random() * 90000);
      candidate = `EYB-${num}`;
      const existing = await client.booking.findUnique({
        where: { bookingNumber: candidate },
        select: { id: true },
      });
      if (!existing) {
        unique = true;
      }
    }
    return candidate;
  }

  /**
   * Helper to check branch isolation
   */
  private static checkBranchAccess(currentUser: CurrentUser, targetBranchId: string) {
    if (currentUser.role === "OWNER") return;
    if (currentUser.role === "BRANCH_ADMIN" && currentUser.branchId !== targetBranchId) {
      throw new ForbiddenError("Forbidden: branch access denied");
    }
  }

  /**
   * Calculate conflict-free available time slots for a branch, service, and date
   */
  static async getAvailableSlots(query: AvailabilityQuery) {
    return await AvailabilityService.calculateServiceSlots({
      branchId: query.branchId,
      serviceId: query.serviceId,
      employeeId: query.employeeId || undefined,
      date: query.date,
      timeZone: query.timeZone,
    });
  }

  /**
   * Calculate sequential multi-service chain slots
   */
  static async getMultiServiceSlots(params: MultiServiceChainParams) {
    return await MultiServiceSchedulingService.calculateMultiServiceChainSlots(params);
  }

  /**
   * Resolve an active, qualified specialist at the branch who is scheduled to work
   * and has no conflicting appointment during [startTime, endTimeWithBuffer].
   * Must be called inside the booking transaction after acquiring advisory locks.
   */
  private static async resolveAvailableSpecialistId(
    tx: any,
    branchId: string,
    serviceId: string,
    startTime: Date,
    endTimeWithBuffer: Date,
    pendingItems: Array<{ employeeId: string; startTime: Date; endTimeWithBuffer: Date }>
  ): Promise<string> {
    const qualified = await tx.employeeService.findMany({
      where: {
        serviceId,
        isQualified: true,
        employee: { branchId, status: "ACTIVE", isActive: true },
      },
      select: { employeeId: true },
    });

    let candidateIds = qualified.map((q: any) => q.employeeId);
    if (candidateIds.length === 0) {
      const branchEmployees = await tx.employee.findMany({
        where: { branchId, status: "ACTIVE", isActive: true },
        select: { id: true },
      });
      candidateIds = branchEmployees.map((e: any) => e.id);
    }

    const schedules = await Promise.all(
      candidateIds.map((id: string) => EmployeeService.getEffectiveScheduleForDate(id, startTime))
    );

    for (let idx = 0; idx < candidateIds.length; idx++) {
      const candidateId = candidateIds[idx];
      const schedule = schedules[idx];
      if (!schedule.isWorking || !schedule.startTime || !schedule.endTime) {
        continue;
      }

      const hasPendingOverlap = pendingItems.some(
        (p) =>
          p.employeeId === candidateId &&
          p.startTime < endTimeWithBuffer &&
          p.endTimeWithBuffer > startTime
      );
      if (hasPendingOverlap) continue;

      const conflict = await tx.bookingItem.findFirst({
        where: {
          employeeId: candidateId,
          booking: {
            OR: [
              { status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] } },
              { status: BookingStatus.PENDING_PAYMENT, reservationExpires: { gt: new Date() } },
            ],
          },
          OR: [
            { AND: [{ startTime: { lte: startTime } }, { endTime: { gt: startTime } }] },
            { AND: [{ startTime: { lt: endTimeWithBuffer } }, { endTime: { gte: endTimeWithBuffer } }] },
            { AND: [{ startTime: { gte: startTime } }, { endTime: { lte: endTimeWithBuffer } }] },
          ],
        },
        select: { id: true },
      });

      if (!conflict) {
        return candidateId;
      }
    }

    throw new BadRequestError("No specialist is available for the selected time slot.");
  }

  /**
   * Create an appointment with concurrency advisory locking and snapshot freezing
   */
  static async createBooking(input: CreateBookingInput, currentUser: CurrentUser) {
    const { branchId, notes } = input;
    const customerId = currentUser.id;

    // 1. Fetch branch
    const branch = await prisma.branch.findUnique({
      where: { id: branchId },
      include: { branchHours: true },
    });
    if (!branch || !branch.isActive) {
      throw new NotFoundError("Branch not found or inactive.");
    }

    // 2. Normalize requested items (multi-service items or single legacy item)
    const rawItems: Array<{
      serviceId: string;
      employeeId?: string | null;
      startTime: Date;
      sequenceOrder: number;
    }> = [];

    if (input.items && input.items.length > 0) {
      input.items.forEach((item, idx) => {
        const start = new Date(item.startTime);
        if (isNaN(start.getTime())) throw new ValidationError("Invalid start time format.");
        rawItems.push({
          serviceId: item.serviceId,
          employeeId: item.employeeId ?? input.employeeId ?? undefined,
          startTime: start,
          sequenceOrder: item.sequenceOrder !== undefined ? item.sequenceOrder : idx,
        });
      });
    } else if (input.serviceId && input.startTime) {
      const start = new Date(input.startTime);
      if (isNaN(start.getTime())) throw new ValidationError("Invalid start time format.");
      rawItems.push({
        serviceId: input.serviceId,
        employeeId: input.employeeId ?? undefined,
        startTime: start,
        sequenceOrder: 0,
      });
    } else {
      throw new ValidationError("Booking items or service details are required.");
    }

    // Batch service & deposit lookups to avoid N+1 sequential queries
    const uniqueServiceIds = Array.from(new Set(rawItems.map((i) => i.serviceId)));
    const fetchedServices = await Promise.all(
      uniqueServiceIds.map((sid) => ServiceRitualService.getServiceById(sid, currentUser, branchId))
    );
    const serviceMap = new Map<string, any>();
    fetchedServices.forEach((srv) => {
      if (!srv.isActive) {
        throw new ValidationError(`Service '${srv.name}' is inactive.`);
      }
      serviceMap.set(srv.id, srv);
    });

    const depositCalculations = await Promise.all(
      uniqueServiceIds.map((sid) => {
        const srv = serviceMap.get(sid)!;
        return ServiceRitualService.getDepositCalculation(sid, branchId, Number(srv.effectivePrice));
      })
    );
    const depositMap = new Map<string, number>();
    uniqueServiceIds.forEach((sid, idx) => {
      depositMap.set(sid, Number(depositCalculations[idx].depositAmount));
    });

    const draftItems: Array<{
      service: any;
      employeeId: string | null;
      startTime: Date;
      endTime: Date;
      endTimeWithBuffer: Date;
      price: number;
      duration: number;
      turnaround: number;
      depositRequired: number;
      sequenceOrder: number;
    }> = [];
    let aggregateTotal = 0;
    let aggregateDeposit = 0;

    for (const item of rawItems) {
      const service = serviceMap.get(item.serviceId)!;
      const price = Number(service.effectivePrice);
      const duration = service.effectiveDuration || 60;
      const turnaround = service.effectiveTurnaround || 15;
      const depositRequired = depositMap.get(item.serviceId) ?? 0;

      aggregateTotal += price;
      aggregateDeposit += depositRequired;

      const endTime = new Date(item.startTime.getTime() + duration * 60000);
      const endTimeWithBuffer = new Date(endTime.getTime() + turnaround * 60000);

      draftItems.push({
        service,
        employeeId: item.employeeId && item.employeeId !== "any" ? item.employeeId : null,
        startTime: item.startTime,
        endTime,
        endTimeWithBuffer,
        price,
        duration,
        turnaround,
        depositRequired,
        sequenceOrder: item.sequenceOrder,
      });
    }

    const totalAmount = aggregateTotal;
    const depositRequired = aggregateDeposit;
    const depositPaid = depositRequired;

    // 3. Concurrency Lock: Lock each distinct (employeeId, dateStr) or branch+day for "any" specialist
    const lockKeys = new Set<string>();
    for (const item of draftItems) {
      const dStr = item.startTime.toISOString().split("T")[0];
      if (item.employeeId) {
        lockKeys.add(`bk_${item.employeeId}_${dStr}`);
      } else {
        lockKeys.add(`bk_branch_${branchId}_${dStr}`);
      }
    }

    return await prisma.$transaction(async (tx: any) => {
      // Acquire transaction-level advisory locks before resolving "any" specialist or checking collisions
      for (const lockStr of lockKeys) {
        let hash = 0;
        for (let i = 0; i < lockStr.length; i++) {
          hash = ((hash << 5) - hash) + lockStr.charCodeAt(i);
          hash |= 0;
        }
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${hash})`;
      }

      // Resolve any unassigned specialists atomically inside the locked transaction
      const preparedItems: Array<{
        service: any;
        employeeId: string;
        startTime: Date;
        endTime: Date;
        endTimeWithBuffer: Date;
        price: number;
        duration: number;
        turnaround: number;
        depositRequired: number;
        sequenceOrder: number;
      }> = [];

      for (const draft of draftItems) {
        const resolvedEmployeeId = draft.employeeId
          ? draft.employeeId
          : await BookingService.resolveAvailableSpecialistId(
              tx,
              branchId,
              draft.service.id,
              draft.startTime,
              draft.endTimeWithBuffer,
              preparedItems
            );

        preparedItems.push({
          ...draft,
          employeeId: resolvedEmployeeId,
        });
      }

      // Batch employee name lookups for immutable snapshotting
      const employeeIds = Array.from(new Set(preparedItems.map((i) => i.employeeId)));
      const employees = await tx.employee.findMany({
        where: { id: { in: employeeIds } },
        select: { id: true, firstName: true, lastName: true },
      });
      const employeeNameMap = new Map<string, string>();
      employees.forEach((emp: any) => {
        employeeNameMap.set(emp.id, `${emp.firstName} ${emp.lastName}`.trim());
      });

      // Batch schedule checks for all unique (employeeId, dateStr) pairs
      const schedulePairs = Array.from(
        new Map(
          preparedItems.map((item) => [
            `${item.employeeId}_${item.startTime.toISOString().split("T")[0]}`,
            { employeeId: item.employeeId, startTime: item.startTime },
          ])
        ).entries()
      );
      const scheduleResults = await Promise.all(
        schedulePairs.map(([, pair]) =>
          EmployeeService.getEffectiveScheduleForDate(pair.employeeId, pair.startTime)
        )
      );
      const scheduleMap = new Map<string, any>();
      schedulePairs.forEach(([key], idx) => {
        scheduleMap.set(key, scheduleResults[idx]);
      });

      // Check collision and working schedule for every item
      for (const item of preparedItems) {
        const schedKey = `${item.employeeId}_${item.startTime.toISOString().split("T")[0]}`;
        const schedule = scheduleMap.get(schedKey);
        if (!schedule?.isWorking || !schedule.startTime || !schedule.endTime) {
          throw new ConflictError("Specialist is not scheduled to work at this date/time.");
        }

        const conflictingBooking = await tx.bookingItem.findFirst({
          where: {
            employeeId: item.employeeId,
            booking: {
              status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, BookingStatus.PENDING_PAYMENT] },
              OR: [
                { status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] } },
                { status: BookingStatus.PENDING_PAYMENT, reservationExpires: { gt: new Date() } },
              ],
            },
            OR: [
              { AND: [{ startTime: { lte: item.startTime } }, { endTime: { gt: item.startTime } }] },
              { AND: [{ startTime: { lt: item.endTimeWithBuffer } }, { endTime: { gte: item.endTimeWithBuffer } }] },
              { AND: [{ startTime: { gte: item.startTime } }, { endTime: { lte: item.endTimeWithBuffer } }] },
            ],
          },
        });

        if (conflictingBooking) {
          throw new ConflictError("Time slot collision / ይህ ሰዓት ተይዟል");
        }
      }

      // Canonical booking number: EYB-[5-6 DIGITS]
      const bookingNumber = await BookingService.generateBookingNumber(tx);

      // Atomic Gift Voucher & Loyalty Points Redemption
      let appliedVoucherCode: string | null = null;
      let appliedVoucherDiscount = 0;
      let appliedPointsRedeemed = 0;
      let finalTotalAmount = totalAmount;

      if (input.voucherCode && input.voucherCode.trim()) {
        const cleanCode = input.voucherCode.trim().toUpperCase();
        const voucher = await tx.giftVoucher.findUnique({ where: { code: cleanCode } });
        if (!voucher || !voucher.isActive) {
          throw new BadRequestError("Invalid or inactive gift voucher code");
        }
        if (voucher.expiresAt && voucher.expiresAt < new Date()) {
          throw new BadRequestError("Gift voucher has expired");
        }
        const avail = Number(voucher.remainingBalance || 0);
        if (avail <= 0) {
          throw new BadRequestError("Gift voucher has zero remaining balance");
        }
        appliedVoucherDiscount = Math.min(finalTotalAmount, avail);
        finalTotalAmount = Math.max(0, finalTotalAmount - appliedVoucherDiscount);
        appliedVoucherCode = cleanCode;

        await tx.giftVoucher.update({
          where: { id: voucher.id },
          data: { remainingBalance: Math.max(0, avail - appliedVoucherDiscount) },
        });
      }

      if (input.redeemPoints && input.redeemPoints > 0) {
        const customerRecord = await tx.user.findUnique({
          where: { id: customerId },
          select: { loyaltyPoints: true },
        });
        const availablePts = customerRecord?.loyaltyPoints ?? 0;
        if (input.redeemPoints > availablePts) {
          throw new BadRequestError("Insufficient loyalty points balance");
        }
        const maxRedeemablePts = Math.floor(finalTotalAmount / 10);
        appliedPointsRedeemed = Math.min(input.redeemPoints, maxRedeemablePts);
        const pointsDiscount = appliedPointsRedeemed * 10;
        finalTotalAmount = Math.max(0, finalTotalAmount - pointsDiscount);

        if (appliedPointsRedeemed > 0) {
          await tx.user.update({
            where: { id: customerId },
            data: { loyaltyPoints: { decrement: appliedPointsRedeemed } },
          });
          await tx.loyaltyTransaction.create({
            data: {
              userId: customerId,
              points: -appliedPointsRedeemed,
              type: "REDEEMED_DISCOUNT",
              description: `Redeemed ${appliedPointsRedeemed} VIP points (-${pointsDiscount.toLocaleString()} ETB) on #${bookingNumber}`,
            },
          });
        }
      }

      const adjustedDepositRequired = Math.min(depositRequired, finalTotalAmount);
      const adjustedDepositPaid = Math.min(depositPaid, finalTotalAmount);
      const adjustedBalanceDue = Math.max(0, finalTotalAmount - adjustedDepositPaid);

      // Create Booking with all items
      const booking = await tx.booking.create({
        data: {
          bookingNumber,
          status: BookingStatus.CONFIRMED,
          totalAmount: finalTotalAmount,
          depositAmount: adjustedDepositRequired,
          depositRequired: adjustedDepositRequired,
          depositPaid: adjustedDepositPaid,
          balanceDue: adjustedBalanceDue,
          voucherCode: appliedVoucherCode,
          voucherDiscount: appliedVoucherDiscount,
          loyaltyPointsRedeemed: appliedPointsRedeemed,
          paymentStatus: "PENDING",
          reservationExpires: new Date(Date.now() + 15 * 60 * 1000),
          notes,
          customerId,
          branchId,
          employeeId: preparedItems[0]?.employeeId,
          items: {
            create: preparedItems.map((item) => ({
              serviceId: item.service.id,
              serviceTitleSnapshot: item.service.name,
              priceSnapshot: item.price,
              durationSnapshot: item.duration,
              depositSnapshot: item.depositRequired,
              snapshotServiceName: item.service.name,
              snapshotPrice: item.price,
              snapshotDurationMinutes: item.duration,
              snapshotDepositAmount: item.depositRequired,
              snapshotEmployeeName: employeeNameMap.get(item.employeeId) || null,
              startTime: item.startTime,
              endTime: item.endTime,
              employeeId: item.employeeId,
              sequenceOrder: item.sequenceOrder,
            })),
          },
        },
        include: {
          items: {
            orderBy: { sequenceOrder: "asc" },
            include: {
              employee: {
                select: { id: true, firstName: true, lastName: true, ritualTitle: true, workstation: true },
              },
              service: {
                select: { id: true, code: true, name: true, amharicName: true },
              },
            },
          },
          branch: {
            select: { id: true, name: true, slug: true, addressLine: true, city: true },
          },
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true, email: true },
          },
        },
      });

      return booking;
    }).then((createdBooking: any) => {
      const hasDeposit = Number(createdBooking.depositRequired || 0) > 0;
      NotificationService.createNotification({
        userId: createdBooking.customerId,
        branchId: createdBooking.branchId,
        title: `Booking #${createdBooking.bookingNumber}`,
        message: hasDeposit
          ? `Reservation created at ${createdBooking.branch?.name}. Please upload your ${Number(createdBooking.depositRequired).toLocaleString()} ETB deposit receipt.`
          : `Your appointment at ${createdBooking.branch?.name} is confirmed!`,
        type: "BOOKING_CREATED",
        link: hasDeposit
          ? `/book/payment/${createdBooking.id}`
          : `/book/confirmation/${createdBooking.bookingNumber}`,
      }).catch(() => {});

      if (createdBooking.customer?.email) {
        EmailService.sendBookingCreatedEmail(createdBooking.customer.email, createdBooking).catch(() => {});
      }

      return createdBooking;
    });
  }

  /**
   * Retrieve current customer's booking history
   */
  static async getMyBookings(
    currentUser: CurrentUser,
    statusFilter?: string,
    pagination?: { page?: number; limit?: number }
  ) {
    const now = new Date();
    const take = Math.min(100, Math.max(1, Number(pagination?.limit) || 100));
    const page = Math.max(1, Number(pagination?.page) || 1);
    const skip = (page - 1) * take;

    const bookings = await prisma.booking.findMany({
      where: {
        customerId: currentUser.id,
      },
      skip,
      take,
      include: {
        items: {
          include: {
            employee: {
              select: { id: true, firstName: true, lastName: true, ritualTitle: true, workstation: true },
            },
            service: {
              select: { id: true, code: true, name: true, amharicName: true },
            },
            review: true,
          },
        },
        branch: {
          select: { id: true, name: true, slug: true, addressLine: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filter = (statusFilter || "ALL").toUpperCase();
    if (filter === "ALL") {
      return bookings;
    }

    if (filter === "UPCOMING") {
      return bookings.filter(
        (b: any) =>
          (b.status === "CONFIRMED" || b.status === "PENDING_PAYMENT" || b.status === "IN_PROGRESS") &&
          (b.items.length === 0 || b.items.some((item: any) => new Date(item.startTime) >= now || b.status === "IN_PROGRESS"))
      );
    }

    if (filter === "PAST") {
      return bookings.filter(
        (b: any) =>
          b.status === "COMPLETED" ||
          (b.status === "CONFIRMED" && b.items.every((item: any) => new Date(item.endTime) < now))
      );
    }

    if (filter === "CANCELLED") {
      return bookings.filter(
        (b: any) =>
          b.status === "CANCELLED" ||
          b.status === "REJECTED" ||
          b.status === "NO_SHOW" ||
          b.status === "EXPIRED"
      );
    }

    return bookings;
  }

  /**
   * Get single booking by UUID or Booking Number with IDOR protection
   */
  static async getBookingByIdOrRef(idOrRef: string, currentUser: CurrentUser) {
    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id: idOrRef }, { bookingNumber: idOrRef }],
      },
      include: {
        items: {
          include: {
            employee: {
              select: { id: true, firstName: true, lastName: true, ritualTitle: true, workstation: true },
            },
            service: {
              select: { id: true, code: true, name: true, amharicName: true },
            },
            review: true,
          },
        },
        branch: {
          select: { id: true, name: true, slug: true, addressLine: true, phoneNumber: true },
        },
        customer: {
          select: { id: true, firstName: true, lastName: true, phone: true, email: true },
        },
      },
    });

    if (!booking) {
      throw new NotFoundError("Appointment booking not found.");
    }

    // Access control: Customer can only view their own booking
    if (currentUser.role === "CUSTOMER" && booking.customerId !== currentUser.id) {
      throw new ForbiddenError("Forbidden: You cannot access another patron's booking.");
    }

    // Branch Admin can only view bookings in their branch
    if (currentUser.role === "BRANCH_ADMIN" && booking.branchId !== currentUser.branchId) {
      throw new ForbiddenError("Forbidden: branch access denied.");
    }

    return booking;
  }

  /**
   * Finite State Machine: Transition appointment status with strict lifecycle rules & IDOR guards
   */
  static async transitionBookingStatus(
    bookingId: string,
    targetStatus: string,
    currentUser: CurrentUser,
    reasonOrOptions?: string | { reason?: string; cancellationReason?: string; refundDetermination?: string; refundAmount?: number }
  ) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        items: {
          include: {
            employee: true,
            service: true,
          },
        },
        branch: true,
        customer: true,
      },
    });

    if (!booking) {
      throw new NotFoundError("Appointment booking not found / ቀጠሮው አልተገኘም");
    }

    const currentStatus = booking.status as string;

    // 1. Validate Target Status in enum
    const validStatuses = Object.keys(VALID_TRANSITIONS);
    if (!validStatuses.includes(targetStatus)) {
      throw new BadRequestError(`Invalid status '${targetStatus}' / ልክ ያልሆነ ሁኔታ`);
    }

    // 2. Validate Finite State Machine Transitions
    const allowedTargets = VALID_TRANSITIONS[currentStatus] || [];
    if (!allowedTargets.includes(targetStatus)) {
      throw new BadRequestError(
        `Illegal transition from ${currentStatus} to ${targetStatus} / ተገቢ ያልሆነ የቀጠሮ ሁኔታ ቅያሬ`
      );
    }

    // 3. Authorization Guards
    if (currentUser.role === "CUSTOMER") {
      if (booking.customerId !== currentUser.id) {
        throw new ForbiddenError("Forbidden: Access denied to other patrons' bookings");
      }
      if (targetStatus !== "CANCELLED") {
        throw new ForbiddenError(
          "Forbidden: Customers can only cancel pending or confirmed appointments"
        );
      }
      if (currentStatus !== "PENDING_PAYMENT" && currentStatus !== "CONFIRMED") {
        throw new BadRequestError(
          `Cannot cancel appointment in status '${currentStatus}'`
        );
      }
    } else if (currentUser.role === "EMPLOYEE") {
      const emp = await prisma.employee.findFirst({
        where: {
          OR: [
            { userId: currentUser.id },
            ...(currentUser.email ? [{ email: currentUser.email }] : []),
            ...(currentUser.phoneNumber ? [{ phone: currentUser.phoneNumber }] : []),
          ],
        },
      });
      const isAssigned =
        emp &&
        (booking.employeeId === emp.id ||
          booking.items.some((it) => it.employeeId === emp.id));

      if (!isAssigned) {
        throw new ForbiddenError(
          "Forbidden: Specialists can only transition their own assigned appointments"
        );
      }
    } else if (currentUser.role === "BRANCH_ADMIN") {
      if (currentUser.branchId && booking.branchId !== currentUser.branchId) {
        throw new ForbiddenError("Forbidden: branch access denied");
      }
    }

    // 4. Update data calculation
    const updateData: any = {
      status: targetStatus as BookingStatus,
    };

    if (targetStatus === "CANCELLED") {
      const reasonStr = typeof reasonOrOptions === "string" ? reasonOrOptions : (reasonOrOptions?.reason || reasonOrOptions?.cancellationReason);
      if (!reasonStr || reasonStr.trim().length < 3) {
        throw new BadRequestError(
          "Cancellation reason is required (minimum 3 characters) / የስረዛ ምክንያት ያስፈልጋል"
        );
      }

      if (currentStatus === "COMPLETED" || currentStatus === "CANCELLED" || currentStatus === "NO_SHOW" || currentStatus === "EXPIRED") {
        throw new BadRequestError(`Cannot cancel appointment in terminal status '${currentStatus}'`);
      }

      // Calculate time horizon until appointment start
      const itemTimes = booking.items.map((it) => new Date(it.startTime).getTime());
      const earliestStartMs = itemTimes.length > 0 ? Math.min(...itemTimes) : new Date(booking.createdAt).getTime();
      const nowMs = Date.now();
      const hoursUntilStart = (earliestStartMs - nowMs) / (1000 * 60 * 60);

      const cutoffHours = (booking.branch as any)?.cancellationCutoffHours ?? 24;
      const depositTotal = Number(booking.depositPaid || booking.depositAmount || 0);

      let refundDetermination = "NONE";
      let refundAmount = 0;

      const explicitDetermination = typeof reasonOrOptions === "object" ? reasonOrOptions?.refundDetermination : undefined;
      const explicitRefundAmount = typeof reasonOrOptions === "object" ? reasonOrOptions?.refundAmount : undefined;

      if (currentUser.role === "CUSTOMER") {
        if (hoursUntilStart >= cutoffHours) {
          refundDetermination = "FULL_REFUND";
          refundAmount = depositTotal;
        } else {
          refundDetermination = "FORFEITED";
          refundAmount = 0;
        }
      } else if (currentUser.role === "BRANCH_ADMIN" || currentUser.role === "OWNER") {
        if (explicitDetermination) {
          refundDetermination = explicitDetermination;
          if (refundDetermination === "FULL_REFUND" || refundDetermination === "CREDIT_VOUCHER") {
            refundAmount = depositTotal;
          } else if (refundDetermination === "PARTIAL_REFUND") {
            refundAmount = explicitRefundAmount !== undefined ? Math.min(Number(explicitRefundAmount), depositTotal) : Math.round(depositTotal / 2);
          } else {
            refundAmount = 0;
          }
        } else {
          refundDetermination = hoursUntilStart >= cutoffHours ? "FULL_REFUND" : "FORFEITED";
          refundAmount = hoursUntilStart >= cutoffHours ? depositTotal : 0;
        }
      } else {
        refundDetermination = hoursUntilStart >= cutoffHours ? "FULL_REFUND" : "FORFEITED";
        refundAmount = hoursUntilStart >= cutoffHours ? depositTotal : 0;
      }

      updateData.cancellationReason = reasonStr.trim();
      updateData.cancelledAt = new Date();
      updateData.cancelledByRole = currentUser.role;
      updateData.refundDetermination = refundDetermination;
      updateData.refundAmount = refundAmount;
    } else if (targetStatus === "NO_SHOW") {
      updateData.refundDetermination = "FORFEITED";
      updateData.refundAmount = 0;
    } else if (targetStatus === "IN_PROGRESS") {
      if (!booking.checkedInAt) {
        updateData.checkedInAt = new Date();
      }
    } else if (targetStatus === "COMPLETED") {
      updateData.balanceDue = 0;
      updateData.paymentStatus = "PAID";
    }

    const updatedBooking = await prisma.booking.update({
      where: { id: bookingId },
      data: updateData,
      include: {
        items: {
          include: {
            employee: true,
            service: true,
          },
        },
        branch: true,
        customer: true,
      },
    });

    // 5. Dispatch Notifications
    try {
      if (targetStatus === "COMPLETED") {
        LoyaltyService.awardPointsForCompletedBooking(
          booking.id,
          booking.customerId,
          Number(booking.totalAmount || 0)
        ).catch(() => {});

        await NotificationService.createNotification({
          userId: booking.customerId,
          branchId: booking.branchId,
          title: "Visit Completed / ተጠናቋል",
          message: `Thank you for visiting ${booking.branch?.name || "Eyob Salon"}. Please share your review!`,
          type: "APPOINTMENT_COMPLETED",
          link: "/my-bookings",
        });
      } else if (targetStatus === "CANCELLED") {
        await NotificationService.notifyBranchAdmins(booking.branchId, {
          title: "Appointment Cancelled / ቀጠሮ ተሰርዟል",
          message: `Booking ${booking.bookingNumber} was cancelled by ${currentUser.role}. Reason: ${updateData.cancellationReason}. Refund: ${updateData.refundDetermination}.`,
          type: "APPOINTMENT_CANCELLED",
          link: `/admin/appointments`,
        });
        if (currentUser.role !== "CUSTOMER" && booking.customerId) {
          await NotificationService.createNotification({
            userId: booking.customerId,
            branchId: booking.branchId,
            title: "Appointment Cancelled / ቀጠሮ ተሰርዟል",
            message: `Booking ${booking.bookingNumber} was cancelled. Refund status: ${updateData.refundDetermination}.`,
            type: "APPOINTMENT_CANCELLED",
            link: "/my-bookings",
          });
        }
        for (const item of booking.items) {
          if (item.employee?.userId) {
            await NotificationService.createNotification({
              userId: item.employee.userId,
              branchId: booking.branchId,
              title: "Appointment Cancelled / ቀጠሮ ተሰርዟል",
              message: `Booking ${booking.bookingNumber} for ${item.service?.name || "service"} was cancelled.`,
              type: "APPOINTMENT_CANCELLED",
              link: "/staff/appointments",
            });
          }
        }
      }
    } catch (notifErr) {
      console.error("Failed to dispatch appointment notification:", notifErr);
    }

    return updatedBooking;
  }

  /**
   * Cancel an appointment
   */
  static async cancelBooking(
    id: string,
    reasonOrOptions: string | { reason?: string; cancellationReason?: string; refundDetermination?: string; refundAmount?: number } | undefined,
    currentUser: CurrentUser
  ) {
    const cancelled = await this.transitionBookingStatus(id, "CANCELLED", currentUser, reasonOrOptions);
    const reasonText =
      typeof reasonOrOptions === "string"
        ? reasonOrOptions
        : reasonOrOptions?.reason || reasonOrOptions?.cancellationReason;

    NotificationService.createNotification({
      userId: cancelled.customerId,
      branchId: cancelled.branchId,
      title: `Cancelled: #${cancelled.bookingNumber}`,
      message: `Your reservation #${cancelled.bookingNumber} has been cancelled.${reasonText ? ` Reason: ${reasonText}` : ""}`,
      type: "BOOKING_CANCELLED",
      link: `/my-bookings`,
    }).catch(() => {});

    if (cancelled.customer?.email) {
      EmailService.sendBookingCancelledEmail(cancelled.customer.email, cancelled, reasonText).catch(() => {});
    }

    const firstStart = cancelled.items?.[0]?.startTime;
    if (firstStart) {
      LoyaltyService.notifyWaitlistForCancellation(cancelled.branchId, new Date(firstStart)).catch(() => {});
    }

    return cancelled;
  }

  /**
   * QR Code / Booking Reference Reception Check-In
   */
  static async checkInByQr(rawCode: string, currentUser: CurrentUser) {
    const cleanCode = (rawCode || "").trim();
    if (!cleanCode) {
      throw new BadRequestError("QR code or booking reference is required");
    }

    let bookingRef = cleanCode;
    let bookingIdCandidate = cleanCode;
    if (cleanCode.toUpperCase().startsWith("EYOB:")) {
      const parts = cleanCode.split(":");
      if (parts[1]) bookingRef = parts[1].trim();
      if (parts[2]) bookingIdCandidate = parts[2].trim();
    }

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [
          { bookingNumber: { equals: bookingRef, mode: "insensitive" } },
          { id: bookingIdCandidate },
        ],
      },
      include: { branch: true },
    });

    if (!booking) {
      throw new NotFoundError("Appointment booking not found for this QR code / ቀጠሮው አልተገኘም");
    }

    return await BookingService.checkIn(booking.id, currentUser);
  }

  /**
   * Front-desk check-in
   */
  static async checkIn(bookingId: string, currentUser: CurrentUser) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { branch: true },
    });
    if (!booking) {
      throw new NotFoundError("Appointment booking not found / ቀጠሮው አልተገኘም");
    }
    if (currentUser.role !== "OWNER") {
      let actorBranchId = currentUser.branchId;
      if (!actorBranchId && currentUser.role === "EMPLOYEE") {
        const emp = await prisma.employee.findFirst({
          where: { userId: currentUser.id },
          select: { branchId: true },
        });
        actorBranchId = emp?.branchId || null;
      }
      if (!actorBranchId || booking.branchId !== actorBranchId) {
        throw new ForbiddenError("Forbidden: branch access denied");
      }
    }
    if (booking.status !== "CONFIRMED" && booking.status !== "PENDING_PAYMENT") {
      throw new BadRequestError(`Cannot check in appointment in status '${booking.status}' / በዚሁ ሁኔታ ውስጥ ያለ ቀጠሮ መግባት አይቻልም`);
    }

    return await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: "IN_PROGRESS",
        checkedInAt: new Date(),
      },
      include: {
        items: {
          include: { employee: true, service: true },
        },
        branch: true,
        customer: true,
      },
    });
  }

  /**
   * Front-desk no-show
   */
  static async noShow(bookingId: string, currentUser: CurrentUser) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { branch: true },
    });
    if (!booking) {
      throw new NotFoundError("Appointment booking not found / ቀጠሮው አልተገኘም");
    }
    if (currentUser.role !== "OWNER") {
      let actorBranchId = currentUser.branchId;
      if (!actorBranchId && currentUser.role === "EMPLOYEE") {
        const emp = await prisma.employee.findFirst({
          where: { userId: currentUser.id },
          select: { branchId: true },
        });
        actorBranchId = emp?.branchId || null;
      }
      if (!actorBranchId || booking.branchId !== actorBranchId) {
        throw new ForbiddenError("Forbidden: branch access denied");
      }
    }
    if (booking.status !== "CONFIRMED" && booking.status !== "PENDING_PAYMENT") {
      throw new BadRequestError(`Cannot mark appointment in status '${booking.status}' as no-show`);
    }

    return await prisma.booking.update({
      where: { id: bookingId },
      data: {
        status: "NO_SHOW",
        refundDetermination: "FORFEITED",
        refundAmount: 0,
      },
      include: {
        items: {
          include: { employee: true, service: true },
        },
        branch: true,
        customer: true,
      },
    });
  }

  /**
   * Reassign specialist to an appointment item
   */
  static async reassignSpecialist(
    bookingId: string,
    params: { bookingItemId?: string; newEmployeeId: string; newStartTime?: string },
    currentUser: CurrentUser
  ) {
    const { bookingItemId, newEmployeeId, newStartTime } = params;
    if (!newEmployeeId) {
      throw new BadRequestError("Target specialist ID is required / አዲስ ባለሙያ ያስፈልጋል");
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        items: {
          include: { employee: true, service: true },
        },
        branch: true,
        customer: true,
      },
    });

    if (!booking) {
      throw new NotFoundError("Appointment booking not found / ቀጠሮው አልተገኘም");
    }

    if (currentUser.role === "BRANCH_ADMIN" && currentUser.branchId && booking.branchId !== currentUser.branchId) {
      throw new ForbiddenError("Forbidden: branch access denied");
    }

    // Determine target item
    let targetItem = bookingItemId
      ? booking.items.find((it) => it.id === bookingItemId)
      : booking.items[0];

    if (!targetItem) {
      throw new NotFoundError("Booking item not found / የአገልግሎት ዝርዝር አልተገኘም");
    }

    // Validate new specialist
    const newEmp = await prisma.employee.findUnique({
      where: { id: newEmployeeId },
      include: {
        services: true,
        branch: true,
      },
    });

    if (!newEmp) {
      throw new NotFoundError("Specialist not found / ባለሙያው አልተገኘም");
    }

    if (newEmp.branchId !== booking.branchId) {
      throw new BadRequestError("Specialist does not belong to this branch / ባለሙያው የዚህ ቅርንጫፍ አይደሉም");
    }

    if (targetItem.serviceId) {
      const isQual = newEmp.services.some(
        (s) => s.serviceId === targetItem.serviceId && s.isQualified
      );
      if (!isQual) {
        throw new BadRequestError("Specialist is not qualified for this service / ባለሙያው ለዚህ አገልግሎት ብቁ አይደለም");
      }
    }

    const effectiveStartTime = newStartTime ? new Date(newStartTime) : new Date(targetItem.startTime);
    const durationMins = targetItem.snapshotDurationMinutes || targetItem.durationSnapshot || 60;
    const effectiveEndTime = new Date(effectiveStartTime.getTime() + durationMins * 60 * 1000);

    // Check Day Off Schedule Exception
    const dateOnly = new Date(effectiveStartTime.toISOString().split("T")[0]);
    const dayOffException = await prisma.scheduleException.findFirst({
      where: {
        employeeId: newEmployeeId,
        date: dateOnly,
        isOff: true,
        status: "ACTIVE",
      },
    });

    if (dayOffException) {
      throw new BadRequestError("Specialist has a scheduled day off on this date / ባለሙያው በዚሁ ቀን እረፍት ላይ ነው");
    }

    // Concurrency advisory lock on new specialist + day
    const dStr = effectiveStartTime.toISOString().split("T")[0];
    const lockKey = `reassign_${newEmployeeId}_${dStr}`;
    let hash = 0;
    for (let i = 0; i < lockKey.length; i++) {
      hash = ((hash << 5) - hash) + lockKey.charCodeAt(i);
      hash |= 0;
    }

    return await prisma.$transaction(async (tx: any) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${hash})`;

      // Check collision with other bookings of new employee
      const conflict = await tx.bookingItem.findFirst({
        where: {
          employeeId: newEmployeeId,
          id: { not: targetItem.id },
          booking: {
            status: { in: ["CONFIRMED", "IN_PROGRESS", "PENDING_PAYMENT"] },
          },
          OR: [
            {
              startTime: { lte: effectiveStartTime },
              endTime: { gt: effectiveStartTime },
            },
            {
              startTime: { lt: effectiveEndTime },
              endTime: { gte: effectiveEndTime },
            },
            {
              startTime: { gte: effectiveStartTime },
              endTime: { lte: effectiveEndTime },
            },
          ],
        },
      });

      if (conflict) {
        throw new BadRequestError("Specialist has a conflicting appointment at this time / ባለሙያው በዚሁ ሰዓት ሌላ ቀጠሮ አላቸው");
      }

      const newSpecialistName = `${newEmp.firstName} ${newEmp.lastName}`.trim();

      await tx.bookingItem.update({
        where: { id: targetItem.id },
        data: {
          employeeId: newEmployeeId,
          snapshotEmployeeName: newSpecialistName,
          startTime: effectiveStartTime,
          endTime: effectiveEndTime,
        },
      });

      if (booking.employeeId === targetItem.employeeId || !booking.employeeId) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { employeeId: newEmployeeId },
        });
      }

      const updatedBooking = await tx.booking.findUnique({
        where: { id: booking.id },
        include: {
          items: {
            include: { employee: true, service: true },
          },
          branch: true,
          customer: true,
        },
      });

      // Dispatch notifications
      try {
        if (newEmp.userId) {
          await NotificationService.createNotification({
            userId: newEmp.userId,
            branchId: booking.branchId,
            title: "New Appointment Assigned / አዲስ ቀጠሮ",
            message: `You were assigned to booking ${booking.bookingNumber} for ${targetItem.service?.name || "Service"}.`,
            type: "APPOINTMENT_ASSIGNED",
            link: "/staff/appointments",
          });
        }
        if (targetItem.employee?.userId && targetItem.employee.id !== newEmployeeId) {
          await NotificationService.createNotification({
            userId: targetItem.employee.userId,
            branchId: booking.branchId,
            title: "Appointment Reassigned / ቀጠሮ ተቀይሯል",
            message: `Booking ${booking.bookingNumber} was reassigned to another specialist.`,
            type: "APPOINTMENT_REASSIGNED",
            link: "/staff/appointments",
          });
        }
        if (booking.customerId) {
          await NotificationService.createNotification({
            userId: booking.customerId,
            branchId: booking.branchId,
            title: "Specialist Update / የባለሙያ ቅያሬ",
            message: `Your specialist for booking ${booking.bookingNumber} has been updated to ${newSpecialistName}.`,
            type: "APPOINTMENT_UPDATED",
            link: "/my-bookings",
          });
        }
      } catch (err) {
        console.error("Failed to send reassignment notifications:", err);
      }

      return updatedBooking;
    });
  }

  /**
   * Reschedule an appointment
   */
  static async rescheduleBooking(
    id: string,
    input: RescheduleBookingInput,
    currentUser: CurrentUser
  ) {
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!booking) {
      throw new NotFoundError("Appointment not found.");
    }

    if (currentUser.role === "CUSTOMER" && booking.customerId !== currentUser.id) {
      throw new ForbiddenError("Forbidden: You cannot reschedule another patron's appointment.");
    }

    if (currentUser.role === "BRANCH_ADMIN" && booking.branchId !== currentUser.branchId) {
      throw new ForbiddenError("Forbidden: branch access denied.");
    }

    if (booking.status === BookingStatus.COMPLETED || booking.status === BookingStatus.CANCELLED) {
      throw new ValidationError("Cannot reschedule a completed or cancelled appointment.");
    }

    const item = booking.items[0];
    if (!item) {
      throw new NotFoundError("Booking item not found.");
    }

    const targetEmployeeId = input.employeeId || item.employeeId;
    if (!targetEmployeeId) {
      throw new ValidationError("Specialist assignment required to reschedule.");
    }

    const newStart = new Date(input.newStartTime);
    const duration = item.durationSnapshot;
    const newEnd = new Date(newStart.getTime() + duration * 60000);
    const newEndWithBuffer = new Date(newEnd.getTime() + 15 * 60000);

    // Advisory lock for rescheduling target slot
    const dateStr = newStart.toISOString().split("T")[0];
    const lockStr = `bk_${targetEmployeeId}_${dateStr}`;
    let hash = 0;
    for (let i = 0; i < lockStr.length; i++) {
      hash = ((hash << 5) - hash) + lockStr.charCodeAt(i);
      hash |= 0;
    }

    return await prisma.$transaction(async (tx: any) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${hash})`;

      // Check collision with other bookings (excluding current item)
      const conflict = await tx.bookingItem.findFirst({
        where: {
          id: { not: item.id },
          employeeId: targetEmployeeId,
          booking: {
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS, BookingStatus.PENDING_PAYMENT] },
            OR: [
              { status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] } },
              { status: BookingStatus.PENDING_PAYMENT, reservationExpires: { gt: new Date() } },
            ],
          },
          AND: [
            { startTime: { lt: newEndWithBuffer } },
            { endTime: { gt: newStart } },
          ],
        },
      });

      if (conflict) {
        throw new ConflictError("The selected rescheduled time slot is unavailable. Please pick an alternative time.");
      }

      await tx.bookingItem.update({
        where: { id: item.id },
        data: {
          startTime: newStart,
          endTime: newEnd,
          employeeId: targetEmployeeId,
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id },
        data: {
          status: BookingStatus.CONFIRMED,
        },
        include: {
          items: {
            include: {
              employee: true,
              service: true,
            },
          },
          branch: true,
        },
      });

      return updatedBooking;
    });
  }

  /**
   * Leave a review on a completed booking item
   */
  static async createReview(bookingItemId: string, input: CreateReviewInput, currentUser: CurrentUser) {
    const item = await prisma.bookingItem.findUnique({
      where: { id: bookingItemId },
      include: { booking: true },
    });

    if (!item) {
      throw new NotFoundError("Booking item not found.");
    }

    if (item.booking.customerId !== currentUser.id) {
      throw new ForbiddenError("You can only review your own appointments.");
    }

    if (item.booking.status !== BookingStatus.COMPLETED) {
      throw new ValidationError("You can only review completed appointments.");
    }

    const review = await prisma.review.upsert({
      where: { bookingItemId },
      update: {
        rating: input.rating,
        comment: input.comment,
      },
      create: {
        bookingItemId,
        rating: input.rating,
        comment: input.comment,
      },
    });

    return review;
  }

  /**
   * Retrieve staff appointments for today or specified date
   */
  static async getStaffAppointments(currentUser: CurrentUser, dateStr?: string, status?: string) {
    const andClauses: any[] = [];

    // 1. Employee scoping
    if (currentUser.role === "EMPLOYEE") {
      const emp = await prisma.employee.findFirst({
        where: {
          OR: [
            { userId: currentUser.id },
            ...(currentUser.phoneNumber ? [{ phone: currentUser.phoneNumber }] : []),
          ],
        },
      });
      if (emp) {
        andClauses.push({
          OR: [
            { employeeId: emp.id },
            { items: { some: { employeeId: emp.id } } },
          ],
        });
      }
    } else if (currentUser.role === "BRANCH_ADMIN") {
      if (currentUser.branchId) {
        andClauses.push({ branchId: currentUser.branchId });
      }
    }

    // 2. Date filtering
    if (dateStr) {
      const [y, m, d] = dateStr.split("-").map(Number);
      const startOfDay = new Date(y, m - 1, d, 0, 0, 0, 0);
      const endOfDay = new Date(y, m - 1, d, 23, 59, 59, 999);
      andClauses.push({
        items: {
          some: {
            startTime: { gte: startOfDay, lte: endOfDay },
          },
        },
      });
    }

    // 3. Status filtering
    if (status && status !== "ALL") {
      andClauses.push({ status: status as BookingStatus });
    }

    const where = andClauses.length > 0 ? { AND: andClauses } : {};

    const appointments = await prisma.booking.findMany({
      where,
      include: {
        items: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true, ritualTitle: true, workstation: true } },
            service: { select: { id: true, code: true, name: true, amharicName: true } },
          },
        },
        branch: { select: { id: true, name: true, slug: true } },
        customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return appointments;
  }

  /**
   * Update appointment status (Accept, Reject, In-Progress, Complete, No-Show)
   */
  static async updateAppointmentStatus(
    bookingId: string,
    newStatus: BookingStatus | string,
    reason: string | undefined,
    currentUser: CurrentUser
  ) {
    return await this.transitionBookingStatus(bookingId, newStatus as string, currentUser, reason);
  }

  /**
   * Get staff weekly availability and schedule exceptions
   */
  static async getStaffAvailability(currentUser: CurrentUser, targetEmployeeId?: string) {
    let empId = targetEmployeeId;

    if (!empId && currentUser.role === "EMPLOYEE") {
      const emp = await prisma.employee.findFirst({
        where: { userId: currentUser.id },
      });
      if (emp) empId = emp.id;
    }

    if (!empId) {
      throw new NotFoundError("Specialist record not found.");
    }

    const employee = await prisma.employee.findUnique({
      where: { id: empId },
      include: {
        schedules: { orderBy: { dayOfWeek: "asc" } },
        scheduleExceptions: {
          where: { date: { gte: new Date() } },
          orderBy: { date: "asc" },
        },
      },
    });

    if (!employee) {
      throw new NotFoundError("Specialist not found.");
    }

    this.checkBranchAccess(currentUser, employee.branchId);

    return employee;
  }

  /**
   * Log emergency leave / availability exception
   */
  static async toggleStaffException(
    input: StaffExceptionInput,
    currentUser: CurrentUser,
    targetEmployeeId?: string
  ) {
    let empId = targetEmployeeId;

    if (!empId && currentUser.role === "EMPLOYEE") {
      const emp = await prisma.employee.findFirst({
        where: { userId: currentUser.id },
      });
      if (emp) empId = emp.id;
    }

    if (!empId) {
      throw new NotFoundError("Specialist record not found.");
    }

    const employee = await prisma.employee.findUnique({
      where: { id: empId },
    });
    if (!employee) throw new NotFoundError("Specialist not found.");

    this.checkBranchAccess(currentUser, employee.branchId);

    const [y, m, d] = input.date.split("-").map(Number);
    const exceptionDate = new Date(Date.UTC(y, m - 1, d));

    const exception = await prisma.scheduleException.create({
      data: {
        employeeId: empId,
        date: exceptionDate,
        isWorking: input.isWorking,
        isOffDay: !input.isWorking,
        startTime: input.startTime,
        endTime: input.endTime,
        reason: input.reason || "Staff availability update",
      },
    });

    return exception;
  }

  /**
   * Admin master appointment oversight across branches
   */
  static async getAdminAppointments(
    currentUser: CurrentUser,
    query: {
      branchId?: string;
      date?: string;
      status?: string;
      specialistId?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    let targetBranchId = query.branchId;
    if (currentUser.role === "BRANCH_ADMIN") {
      if (query.branchId && query.branchId !== "all" && query.branchId !== currentUser.branchId) {
        throw new ForbiddenError("Forbidden: branch access denied");
      }
      targetBranchId = currentUser.branchId || undefined;
    } else if (currentUser.role === "EMPLOYEE") {
      const emp = await prisma.employee.findFirst({
        where: {
          OR: [
            { userId: currentUser.id },
            ...(currentUser.email ? [{ email: currentUser.email }] : []),
            ...(currentUser.phoneNumber ? [{ phone: currentUser.phoneNumber }] : []),
          ],
        },
      });
      if (emp) {
        targetBranchId = emp.branchId;
      }
    }

    const where: any = {};
    if (targetBranchId && targetBranchId !== "all") {
      where.branchId = targetBranchId;
    }

    if (query.status && query.status !== "ALL") {
      where.status = query.status as BookingStatus;
    }

    const itemFilter: any = {};
    if (query.date) {
      const [y, m, d] = query.date.split("-").map(Number);
      const startOfDay = new Date(y, m - 1, d, 0, 0, 0, 0);
      const endOfDay = new Date(y, m - 1, d, 23, 59, 59, 999);
      itemFilter.startTime = { gte: startOfDay, lte: endOfDay };
    }

    if (query.specialistId) {
      itemFilter.employeeId = query.specialistId;
    }

    if (Object.keys(itemFilter).length > 0) {
      where.items = { some: itemFilter };
    }

    if (query.search) {
      where.OR = [
        { bookingNumber: { contains: query.search, mode: "insensitive" } },
        { customer: { firstName: { contains: query.search, mode: "insensitive" } } },
        { customer: { lastName: { contains: query.search, mode: "insensitive" } } },
        { customer: { phone: { contains: query.search, mode: "insensitive" } } },
      ];
    }

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const [total, appointments] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        include: {
          items: {
            include: {
              employee: { select: { id: true, firstName: true, lastName: true, ritualTitle: true, workstation: true } },
              service: { select: { id: true, code: true, name: true, amharicName: true } },
            },
          },
          branch: { select: { id: true, name: true, slug: true } },
          customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    // Compute status counts for metrics bar
    const countsWhere = targetBranchId ? { branchId: targetBranchId } : {};
    const [totalAll, confirmed, inProgress, completed, cancelled, rejected] = await Promise.all([
      prisma.booking.count({ where: countsWhere }),
      prisma.booking.count({ where: { ...countsWhere, status: BookingStatus.CONFIRMED } }),
      prisma.booking.count({ where: { ...countsWhere, status: BookingStatus.IN_PROGRESS } }),
      prisma.booking.count({ where: { ...countsWhere, status: BookingStatus.COMPLETED } }),
      prisma.booking.count({ where: { ...countsWhere, status: BookingStatus.CANCELLED } }),
      prisma.booking.count({ where: { ...countsWhere, status: BookingStatus.REJECTED } }),
    ]);

    return {
      appointments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      counts: {
        total: totalAll,
        confirmed,
        inProgress,
        completed,
        cancelled,
        rejected,
      },
    };
  }

  /**
   * Income reporting: daily or monthly income from completed bookings
   */
  static async getIncomeReport(
    currentUser: CurrentUser,
    period: "DAILY" | "MONTHLY",
    branchId?: string,
    startDateStr?: string,
    endDateStr?: string
  ) {
    let targetBranchId = branchId;
    if (currentUser.role === "BRANCH_ADMIN") {
      targetBranchId = currentUser.branchId || undefined;
    }

    const where: any = {
      status: BookingStatus.COMPLETED,
    };

    if (targetBranchId) {
      where.branchId = targetBranchId;
    }

    if (startDateStr && endDateStr) {
      where.createdAt = {
        gte: new Date(startDateStr),
        lte: new Date(endDateStr),
      };
    }

    const completedBookings = await prisma.booking.findMany({
      where,
      select: {
        id: true,
        totalAmount: true,
        depositPaid: true,
        createdAt: true,
        branch: { select: { id: true, name: true } },
      },
    });

    const totalIncome = completedBookings.reduce(
      (sum: number, b: any) => sum + Number(b.totalAmount),
      0
    );
    const totalDeposits = completedBookings.reduce(
      (sum: number, b: any) => sum + Number(b.depositPaid),
      0
    );

    return {
      period,
      branchId: targetBranchId || "ALL",
      count: completedBookings.length,
      totalIncome,
      totalDeposits,
      bookings: completedBookings,
    };
  }
}
