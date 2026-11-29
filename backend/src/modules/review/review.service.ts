import prisma from "../../utils/prisma";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../errors/AppError";
import { UserRole } from "@prisma/client";

interface CurrentUser {
  id: string;
  role: UserRole;
  branchId: string | null;
}

export class ReviewService {
  static async createReview(
    customerId: string,
    data: { bookingItemId: string; rating: number; comment?: string }
  ) {
    const bookingItem = await prisma.bookingItem.findUnique({
      where: { id: data.bookingItemId },
      include: {
        booking: true,
        review: true,
        service: { select: { id: true, name: true, amharicName: true } },
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    if (!bookingItem) {
      throw new NotFoundError("Booking item not found");
    }

    if (bookingItem.booking.customerId !== customerId) {
      throw new ForbiddenError("You can only review your own completed appointments");
    }

    if (bookingItem.booking.status !== "COMPLETED") {
      throw new BadRequestError("Only completed appointments can be reviewed");
    }

    if (bookingItem.review) {
      throw new ConflictError("A review has already been submitted for this service");
    }

    const review = await prisma.review.create({
      data: {
        bookingItemId: bookingItem.id,
        bookingId: bookingItem.bookingId,
        customerId: bookingItem.booking.customerId,
        branchId: bookingItem.booking.branchId,
        serviceId: bookingItem.serviceId,
        employeeId: bookingItem.employeeId,
        rating: data.rating,
        comment: data.comment || null,
      },
    });

    return review;
  }

  static async listReviews(filters: {
    branchId?: string;
    serviceId?: string;
    employeeId?: string;
    limit: number;
  }) {
    const where: any = {};

    if (filters.branchId && filters.branchId !== "all") {
      where.OR = [
        { branchId: filters.branchId },
        { bookingItem: { booking: { branchId: filters.branchId } } },
      ];
    }
    if (filters.serviceId) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { serviceId: filters.serviceId },
            { bookingItem: { serviceId: filters.serviceId } },
          ],
        },
      ];
    }
    if (filters.employeeId) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { employeeId: filters.employeeId },
            { bookingItem: { employeeId: filters.employeeId } },
          ],
        },
      ];
    }

    const [reviews, agg] = await Promise.all([
      prisma.review.findMany({
        where,
        include: {
          bookingItem: {
            include: {
              service: { select: { id: true, name: true, amharicName: true } },
              employee: { select: { id: true, firstName: true, lastName: true, ritualTitle: true } },
              booking: {
                select: {
                  id: true,
                  branchId: true,
                  branch: { select: { id: true, name: true } },
                  customer: { select: { firstName: true, lastName: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: filters.limit,
      }),
      prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: { id: true },
      }),
    ]);

    const formattedReviews = reviews.map((r) => {
      const cust = r.bookingItem.booking.customer;
      const customerName = cust
        ? `${cust.firstName} ${cust.lastName ? `${cust.lastName[0]}.` : ""}`.trim()
        : "Verified Client";

      const sp = r.bookingItem.employee;
      const specialistName = sp
        ? `${sp.firstName} ${sp.lastName}`.trim()
        : r.bookingItem.snapshotEmployeeName || "Specialist";

      const svc = r.bookingItem.service;
      const serviceName = svc?.name || r.bookingItem.snapshotServiceName || r.bookingItem.serviceTitleSnapshot;
      const serviceNameAm = svc?.amharicName || null;

      return {
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        customerName,
        serviceId: r.serviceId || r.bookingItem.serviceId,
        serviceName,
        serviceNameAm,
        employeeId: r.employeeId || r.bookingItem.employeeId,
        specialistName,
        branchId: r.branchId || r.bookingItem.booking.branchId,
        branchName: r.bookingItem.booking.branch?.name || "Eyob Salon",
      };
    });

    return {
      reviews: formattedReviews,
      averageRating: agg._avg.rating ? Number(agg._avg.rating.toFixed(2)) : 0,
      totalReviews: agg._count.id,
    };
  }

  static async getSummary(currentUser: CurrentUser, branchIdFilter?: string) {
    const effectiveBranchId =
      currentUser.role === "BRANCH_ADMIN"
        ? currentUser.branchId || undefined
        : branchIdFilter && branchIdFilter !== "all"
        ? branchIdFilter
        : undefined;

    const where: any = effectiveBranchId
      ? {
          OR: [
            { branchId: effectiveBranchId },
            { bookingItem: { booking: { branchId: effectiveBranchId } } },
          ],
        }
      : {};

    const reviews = await prisma.review.findMany({
      where,
      include: {
        bookingItem: {
          include: {
            service: { select: { id: true, name: true } },
            employee: { select: { id: true, firstName: true, lastName: true } },
            booking: {
              select: {
                branchId: true,
                branch: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    const byBranch: Record<string, { id: string; name: string; sum: number; count: number }> = {};
    const bySpecialist: Record<string, { id: string; name: string; sum: number; count: number }> = {};
    const byService: Record<string, { id: string; name: string; sum: number; count: number }> = {};

    let totalSum = 0;
    for (const r of reviews) {
      totalSum += r.rating;

      const bId = r.branchId || r.bookingItem.booking.branchId;
      const bName = r.bookingItem.booking.branch?.name || "Branch";
      if (!byBranch[bId]) byBranch[bId] = { id: bId, name: bName, sum: 0, count: 0 };
      byBranch[bId].sum += r.rating;
      byBranch[bId].count += 1;

      const eId = r.employeeId || r.bookingItem.employeeId;
      if (eId) {
        const sp = r.bookingItem.employee;
        const eName = sp ? `${sp.firstName} ${sp.lastName}`.trim() : r.bookingItem.snapshotEmployeeName || "Specialist";
        if (!bySpecialist[eId]) bySpecialist[eId] = { id: eId, name: eName, sum: 0, count: 0 };
        bySpecialist[eId].sum += r.rating;
        bySpecialist[eId].count += 1;
      }

      const sId = r.serviceId || r.bookingItem.serviceId;
      if (sId) {
        const sName = r.bookingItem.service?.name || r.bookingItem.snapshotServiceName || "Service";
        if (!byService[sId]) byService[sId] = { id: sId, name: sName, sum: 0, count: 0 };
        byService[sId].sum += r.rating;
        byService[sId].count += 1;
      }
    }

    const toMetrics = (map: Record<string, { id: string; name: string; sum: number; count: number }>) =>
      Object.values(map).map((m) => ({
        id: m.id,
        name: m.name,
        averageRating: Number((m.sum / m.count).toFixed(2)),
        totalReviews: m.count,
      }));

    return {
      overall: {
        averageRating: reviews.length > 0 ? Number((totalSum / reviews.length).toFixed(2)) : 0,
        totalReviews: reviews.length,
      },
      byBranch: toMetrics(byBranch),
      bySpecialist: toMetrics(bySpecialist),
      byService: toMetrics(byService),
    };
  }
}

