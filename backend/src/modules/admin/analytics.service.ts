import { BookingStatus } from "@prisma/client";
import prisma from "../../utils/prisma";
import { CurrentUser } from "../booking/booking.service";

export type BiRange = "7d" | "30d" | "90d" | "12m";

const RANGE_DAYS: Record<BiRange, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
  "12m": 365,
};

function formatEthHourLabel(hour24: number): string {
  const eth = ((hour24 - 6 + 12) % 12) || 12;
  const period = hour24 >= 6 && hour24 < 12 ? "Morning" : hour24 >= 12 && hour24 < 18 ? "Afternoon" : "Evening";
  return `${eth}:00 ${period}`;
}

function pctDelta(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export class AnalyticsService {
  static async getBiDashboard(
    currentUser: CurrentUser,
    rangeParam?: string,
    branchIdParam?: string
  ) {
    const range: BiRange =
      rangeParam === "7d" || rangeParam === "30d" || rangeParam === "90d" || rangeParam === "12m"
        ? rangeParam
        : "30d";
    const days = RANGE_DAYS[range];

    const effectiveBranchId =
      currentUser.role === "BRANCH_ADMIN" && currentUser.branchId
        ? currentUser.branchId
        : branchIdParam && branchIdParam !== "all"
        ? branchIdParam
        : undefined;

    const now = new Date();
    const currentStart = new Date(now.getTime() - days * 86400000);
    const prevStart = new Date(currentStart.getTime() - days * 86400000);

    const branchWhere = effectiveBranchId ? { branchId: effectiveBranchId } : {};

    const [currentBookings, prevBookings, branches, employees, reviews] = await Promise.all([
      prisma.booking.findMany({
        where: { ...branchWhere, createdAt: { gte: currentStart, lte: now } },
        include: {
          branch: { select: { id: true, name: true } },
          customer: { select: { id: true, firstName: true, lastName: true, phone: true } },
          items: {
            include: {
              service: { select: { id: true, name: true } },
              employee: { select: { id: true, firstName: true, lastName: true } },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.booking.findMany({
        where: { ...branchWhere, createdAt: { gte: prevStart, lt: currentStart } },
        select: {
          status: true,
          totalAmount: true,
          depositPaid: true,
          depositRequired: true,
          paymentStatus: true,
        },
      }),
      prisma.branch.findMany({
        where: effectiveBranchId ? { id: effectiveBranchId } : { isActive: true },
        select: { id: true, name: true },
      }),
      prisma.employee.findMany({
        where: { ...branchWhere, status: "ACTIVE", isActive: true },
        include: {
          branch: { select: { id: true, name: true } },
          schedules: true,
        },
      }),
      prisma.review.findMany({
        where: effectiveBranchId ? { branchId: effectiveBranchId } : {},
        select: { employeeId: true, rating: true },
      }),
    ]);

    // 1. KPI Summary
    const nonCancelled = currentBookings.filter(
      (b) => b.status !== BookingStatus.CANCELLED && b.status !== BookingStatus.EXPIRED && b.status !== BookingStatus.REJECTED
    );
    const completed = currentBookings.filter((b) => b.status === BookingStatus.COMPLETED);
    const cancelledOrNoShow = currentBookings.filter(
      (b) => b.status === BookingStatus.CANCELLED || b.status === BookingStatus.NO_SHOW
    );

    const totalRevenue = nonCancelled.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    const verifiedDeposits = currentBookings
      .filter((b) => b.paymentStatus === "VERIFIED" || b.paymentStatus === "PAID")
      .reduce((sum, b) => sum + Number(b.depositPaid || b.depositRequired || 0), 0);
    const pendingDepositValue = currentBookings
      .filter((b) => b.paymentStatus === "PENDING" || b.paymentStatus === "RECEIPT_SUBMITTED")
      .reduce((sum, b) => sum + Number(b.depositRequired || 0), 0);

    const prevNonCancelled = prevBookings.filter(
      (b) => b.status !== BookingStatus.CANCELLED && b.status !== BookingStatus.EXPIRED && b.status !== BookingStatus.REJECTED
    );
    const prevCompleted = prevBookings.filter((b) => b.status === BookingStatus.COMPLETED);
    const prevRevenue = prevNonCancelled.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    const prevDeposits = prevBookings
      .filter((b) => b.paymentStatus === "VERIFIED" || b.paymentStatus === "PAID")
      .reduce((sum, b) => sum + Number(b.depositPaid || b.depositRequired || 0), 0);

    const cancellationRate =
      currentBookings.length > 0
        ? Math.round((cancelledOrNoShow.length / currentBookings.length) * 1000) / 10
        : 0;
    const avgTicketValue =
      nonCancelled.length > 0 ? Math.round(totalRevenue / nonCancelled.length) : 0;

    // 2. Revenue & Deposit Trend (daily for <= 30d, weekly for > 30d)
    const bucketMap = new Map<string, { date: string; label: string; revenue: number; deposits: number; bookings: number }>();
    const useWeekly = days > 30;
    for (const b of nonCancelled) {
      const d = new Date(b.createdAt);
      let key: string;
      let label: string;
      if (useWeekly) {
        const weekStart = new Date(d);
        weekStart.setUTCDate(d.getUTCDate() - d.getUTCDay());
        key = weekStart.toISOString().split("T")[0];
        label = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      } else {
        key = d.toISOString().split("T")[0];
        label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      }
      if (!bucketMap.has(key)) {
        bucketMap.set(key, { date: key, label, revenue: 0, deposits: 0, bookings: 0 });
      }
      const entry = bucketMap.get(key)!;
      entry.revenue += Number(b.totalAmount || 0);
      if (b.paymentStatus === "VERIFIED" || b.paymentStatus === "PAID") {
        entry.deposits += Number(b.depositPaid || b.depositRequired || 0);
      }
      entry.bookings += 1;
    }
    const trend = Array.from(bucketMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // 3. Specialist Utilization & Leaderboard
    const ratingByEmp = new Map<string, { sum: number; count: number }>();
    for (const r of reviews) {
      if (!r.employeeId) continue;
      if (!ratingByEmp.has(r.employeeId)) ratingByEmp.set(r.employeeId, { sum: 0, count: 0 });
      const rec = ratingByEmp.get(r.employeeId)!;
      rec.sum += r.rating;
      rec.count += 1;
    }

    const empStats = new Map<string, { bookings: number; completed: number; revenue: number; bookedMins: number }>();
    for (const b of nonCancelled) {
      for (const item of b.items) {
        if (!item.employeeId) continue;
        if (!empStats.has(item.employeeId)) {
          empStats.set(item.employeeId, { bookings: 0, completed: 0, revenue: 0, bookedMins: 0 });
        }
        const st = empStats.get(item.employeeId)!;
        st.bookings += 1;
        if (b.status === BookingStatus.COMPLETED) st.completed += 1;
        st.revenue += Number(item.snapshotPrice || item.priceSnapshot || 0);
        st.bookedMins += Number(item.snapshotDurationMinutes || item.durationSnapshot || 60);
      }
    }

    const weeksInRange = Math.max(1, days / 7);
    const specialistLeaderboard = employees
      .map((emp) => {
        const st = empStats.get(emp.id) || { bookings: 0, completed: 0, revenue: 0, bookedMins: 0 };
        const rt = ratingByEmp.get(emp.id);
        let weeklyMins = 0;
        for (const sch of emp.schedules || []) {
          if (!sch.isWorking) continue;
          const [sh, sm] = sch.startTime.split(":").map(Number);
          const [eh, em] = sch.endTime.split(":").map(Number);
          weeklyMins += Math.max(0, eh * 60 + em - (sh * 60 + sm));
        }
        if (weeklyMins === 0) weeklyMins = 48 * 60; // Default 48h/week
        const scheduledHours = Math.round((weeklyMins * weeksInRange) / 60);
        const bookedHours = Math.round((st.bookedMins / 60) * 10) / 10;
        const utilizationPct = scheduledHours > 0 ? Math.min(100, Math.round((bookedHours / scheduledHours) * 100)) : 0;

        return {
          id: emp.id,
          name: `${emp.firstName} ${emp.lastName}`.trim(),
          branchName: emp.branch?.name || "—",
          completedBookings: st.completed,
          totalBookings: st.bookings,
          revenueGenerated: st.revenue,
          avgRating: rt ? Math.round((rt.sum / rt.count) * 10) / 10 : null,
          reviewCount: rt ? rt.count : 0,
          bookedHours,
          scheduledHours,
          utilizationPct,
        };
      })
      .sort((a, b) => b.revenueGenerated - a.revenueGenerated || b.totalBookings - a.totalBookings);

    // 4. Peak-Hour & Day-of-Week Heatmap (Addis Ababa UTC+3, hours 7..20)
    const hours = Array.from({ length: 14 }, (_, i) => i + 7);
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const heatMatrix = new Map<string, number>();
    let maxHeatCount = 0;

    for (const b of nonCancelled) {
      for (const item of b.items) {
        const addisTime = new Date(new Date(item.startTime).getTime() + 3 * 3600000);
        const dow = addisTime.getUTCDay();
        const hr = addisTime.getUTCHours();
        const key = `${dow}_${hr}`;
        const nextVal = (heatMatrix.get(key) || 0) + 1;
        heatMatrix.set(key, nextVal);
        if (nextVal > maxHeatCount) maxHeatCount = nextVal;
      }
    }

    const heatmap = {
      days: dayNames,
      hours: hours.map((h) => ({ hour24: h, label: formatEthHourLabel(h) })),
      maxCount: maxHeatCount,
      cells: dayNames.map((_, dow) =>
        hours.map((hr) => heatMatrix.get(`${dow}_${hr}`) || 0)
      ),
    };

    // 5. Branch Comparison
    const branchComparison = branches.map((br) => {
      const brBookings = currentBookings.filter((b) => b.branchId === br.id);
      const brActive = brBookings.filter(
        (b) => b.status !== BookingStatus.CANCELLED && b.status !== BookingStatus.EXPIRED && b.status !== BookingStatus.REJECTED
      );
      const brRevenue = brActive.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
      const brDepositsRequired = brActive.reduce((s, b) => s + Number(b.depositRequired || 0), 0);
      const brVerifiedDeposits = brBookings
        .filter((b) => b.paymentStatus === "VERIFIED" || b.paymentStatus === "PAID")
        .reduce((s, b) => s + Number(b.depositPaid || b.depositRequired || 0), 0);

      const serviceCounts = new Map<string, number>();
      for (const b of brActive) {
        for (const it of b.items) {
          const sName = it.service?.name || it.snapshotServiceName || "Service";
          serviceCounts.set(sName, (serviceCounts.get(sName) || 0) + 1);
        }
      }
      const topService =
        Array.from(serviceCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

      return {
        id: br.id,
        name: br.name,
        revenue: brRevenue,
        verifiedDeposits: brVerifiedDeposits,
        depositCollectionRate:
          brDepositsRequired > 0
            ? Math.min(100, Math.round((brVerifiedDeposits / brDepositsRequired) * 100))
            : 100,
        bookingCount: brActive.length,
        completedCount: brBookings.filter((b) => b.status === BookingStatus.COMPLETED).length,
        topService,
      };
    });

    // 6. Repeat-Customer Retention Cohorts
    const customerVisits = new Map<
      string,
      { id: string; name: string; phone: string; visits: number; totalSpent: number; dates: number[] }
    >();
    for (const b of nonCancelled) {
      if (!b.customer) continue;
      if (!customerVisits.has(b.customerId)) {
        customerVisits.set(b.customerId, {
          id: b.customerId,
          name: `${b.customer.firstName} ${b.customer.lastName}`.trim(),
          phone: b.customer.phone,
          visits: 0,
          totalSpent: 0,
          dates: [],
        });
      }
      const c = customerVisits.get(b.customerId)!;
      c.visits += 1;
      c.totalSpent += Number(b.totalAmount || 0);
      c.dates.push(new Date(b.createdAt).getTime());
    }

    const allGuests = Array.from(customerVisits.values());
    const returningCustomers = allGuests.filter((g) => g.visits >= 2).length;
    const newCustomers = allGuests.length - returningCustomers;
    const retentionRatePct =
      allGuests.length > 0 ? Math.round((returningCustomers / allGuests.length) * 1000) / 10 : 0;

    const cohortRetention = (windowDays: number) => {
      if (allGuests.length === 0) return 0;
      const ms = windowDays * 86400000;
      const retained = allGuests.filter((g) => {
        if (g.dates.length < 2) return false;
        const sorted = [...g.dates].sort((a, b) => a - b);
        return sorted[sorted.length - 1] - sorted[0] <= ms;
      }).length;
      return Math.round((retained / allGuests.length) * 1000) / 10;
    };

    const topRepeatClients = allGuests
      .sort((a, b) => b.visits - a.visits || b.totalSpent - a.totalSpent)
      .slice(0, 6)
      .map(({ id, name, phone, visits, totalSpent }) => ({
        id,
        name,
        phone,
        visits,
        totalSpent,
      }));

    return {
      range,
      kpis: {
        totalRevenue,
        revenueDeltaPct: pctDelta(totalRevenue, prevRevenue),
        verifiedDeposits,
        depositsDeltaPct: pctDelta(verifiedDeposits, prevDeposits),
        pendingDepositValue,
        completedAppointments: completed.length,
        completedDeltaPct: pctDelta(completed.length, prevCompleted.length),
        cancellationRate,
        avgTicketValue,
        totalBookings: currentBookings.length,
      },
      trend,
      specialistLeaderboard,
      heatmap,
      branchComparison,
      retention: {
        newCustomers,
        returningCustomers,
        retentionRatePct,
        retention30dPct: cohortRetention(30),
        retention60dPct: cohortRetention(60),
        retention90dPct: cohortRetention(90),
        topRepeatClients,
      },
    };
  }
}

