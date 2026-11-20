import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/utils/password";

const prisma = new PrismaClient();
const BASE_URL = process.env.API_BASE_URL || "http://localhost:3000/api/v1";

interface TestResult {
  step: string;
  scenario: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function record(step: string, scenario: string, passed: boolean, details: string) {
  results.push({ step, scenario, passed, details });
  console.log(`[${passed ? "✓ PASS" : "✗ FAIL"}] [${step}] ${scenario}: ${details}`);
}

async function postJson(endpoint: string, data: any, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json };
}

async function patchJson(endpoint: string, data: any, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(data),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json };
}

async function getJson(endpoint: string, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { "Content-Type": "application/json", ...headers },
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json };
}

async function deleteJson(endpoint: string, headers: Record<string, string> = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", ...headers },
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json };
}

async function run() {
  console.log("=================================================================");
  console.log(" EYOB SALON — SPRINT 8 EPIC 8: OPERATIONS & SHIFTS AUDIT         ");
  console.log("=================================================================\n");

  const pwd = await hashPassword("Password123!");

  // 1. Setup Branches
  const boleBranch = await prisma.branch.upsert({
    where: { slug: "epic8-bole" },
    update: { isActive: true, cancellationCutoffHours: 24 },
    create: {
      name: "Epic8 Bole Sanctuary",
      slug: "epic8-bole",
      addressLine: "Bole Medhanialem",
      city: "Addis Ababa",
      phoneNumber: "+251911880001",
      cancellationCutoffHours: 24,
      isActive: true,
    },
  });

  const kazanchisBranch = await prisma.branch.upsert({
    where: { slug: "epic8-kazanchis" },
    update: { isActive: true, cancellationCutoffHours: 24 },
    create: {
      name: "Epic8 Kazanchis Sanctuary",
      slug: "epic8-kazanchis",
      addressLine: "Kazanchis",
      city: "Addis Ababa",
      phoneNumber: "+251911880002",
      cancellationCutoffHours: 24,
      isActive: true,
    },
  });

  // 2. Setup Category & Services
  const category = await prisma.serviceCategory.upsert({
    where: { slug: "epic8-hair" },
    update: { isActive: true },
    create: {
      name: "Epic8 Hair Rituals",
      slug: "epic8-hair",
      isActive: true,
    },
  });

  const hairService = await prisma.service.upsert({
    where: { code: "EPIC8-SRV-1" },
    update: { isActive: true, basePrice: 2000, durationMinutes: 60, approvalStatus: "APPROVED" },
    create: {
      code: "EPIC8-SRV-1",
      name: "Epic8 Royal Hair Ritual",
      amharicName: "የፀጉር አሰራር",
      slug: "epic8-royal-hair",
      basePrice: 2000,
      durationMinutes: 60,
      categoryId: category.id,
      branchId: boleBranch.id,
      isActive: true,
      approvalStatus: "APPROVED",
    },
  });

  await prisma.branchService.upsert({
    where: {
      branchId_serviceId: {
        branchId: boleBranch.id,
        serviceId: hairService.id,
      },
    },
    update: { isActive: true, customPrice: 2000, requiredDeposit: 400 },
    create: {
      branchId: boleBranch.id,
      serviceId: hairService.id,
      customPrice: 2000,
      requiredDeposit: 400,
      isActive: true,
    },
  });

  await prisma.branchService.upsert({
    where: {
      branchId_serviceId: {
        branchId: kazanchisBranch.id,
        serviceId: hairService.id,
      },
    },
    update: { isActive: true, customPrice: 2000, requiredDeposit: 400 },
    create: {
      branchId: kazanchisBranch.id,
      serviceId: hairService.id,
      customPrice: 2000,
      requiredDeposit: 400,
      isActive: true,
    },
  });

  // 3. Setup Users & Roles
  // Owner
  const ownerUser = await prisma.user.upsert({
    where: { email: "owner.epic8@eyobsalon.com" },
    update: { role: "OWNER", password: pwd, phone: "+251911880010" },
    create: {
      email: "owner.epic8@eyobsalon.com",
      phone: "+251911880010",
      password: pwd,
      firstName: "Owner",
      lastName: "Epic8",
      role: "OWNER",
    },
  });

  // Bole Admin
  const boleAdminUser = await prisma.user.upsert({
    where: { email: "admin.bole.epic8@eyobsalon.com" },
    update: { role: "BRANCH_ADMIN", branchId: boleBranch.id, password: pwd, phone: "+251911880011" },
    create: {
      email: "admin.bole.epic8@eyobsalon.com",
      phone: "+251911880011",
      password: pwd,
      firstName: "BoleAdmin",
      lastName: "Epic8",
      role: "BRANCH_ADMIN",
      branchId: boleBranch.id,
    },
  });

  // Kazanchis Admin
  const kazAdminUser = await prisma.user.upsert({
    where: { email: "admin.kaz.epic8@eyobsalon.com" },
    update: { role: "BRANCH_ADMIN", branchId: kazanchisBranch.id, password: pwd, phone: "+251911880012" },
    create: {
      email: "admin.kaz.epic8@eyobsalon.com",
      phone: "+251911880012",
      password: pwd,
      firstName: "KazAdmin",
      lastName: "Epic8",
      role: "BRANCH_ADMIN",
      branchId: kazanchisBranch.id,
    },
  });

  // Specialist 1 (Bole - Qualified)
  const spec1User = await prisma.user.upsert({
    where: { email: "spec1.epic8@eyobsalon.com" },
    update: { role: "EMPLOYEE", branchId: boleBranch.id, password: pwd, phone: "+251911880021" },
    create: {
      email: "spec1.epic8@eyobsalon.com",
      phone: "+251911880021",
      password: pwd,
      firstName: "Selam",
      lastName: "Primary",
      role: "EMPLOYEE",
      branchId: boleBranch.id,
    },
  });

  const employee1 = await prisma.employee.upsert({
    where: { userId: spec1User.id },
    update: {
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 101",
      phone: "+251911880021",
      email: "spec1.epic8@eyobsalon.com",
    },
    create: {
      userId: spec1User.id,
      email: "spec1.epic8@eyobsalon.com",
      firstName: "Selam",
      lastName: "Primary",
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 101",
      phone: "+251911880021",
    },
  });

  await prisma.employeeService.upsert({
    where: {
      employeeId_serviceId: {
        employeeId: employee1.id,
        serviceId: hairService.id,
      },
    },
    update: { customDurationMinutes: 60, isQualified: true },
    create: {
      employeeId: employee1.id,
      serviceId: hairService.id,
      customDurationMinutes: 60,
      isQualified: true,
    },
  });

  // Specialist 2 (Bole - Qualified for Reassignment)
  const spec2User = await prisma.user.upsert({
    where: { email: "spec2.epic8@eyobsalon.com" },
    update: { role: "EMPLOYEE", branchId: boleBranch.id, password: pwd, phone: "+251911880022" },
    create: {
      email: "spec2.epic8@eyobsalon.com",
      phone: "+251911880022",
      password: pwd,
      firstName: "Hanan",
      lastName: "Secondary",
      role: "EMPLOYEE",
      branchId: boleBranch.id,
    },
  });

  const employee2 = await prisma.employee.upsert({
    where: { userId: spec2User.id },
    update: {
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 102",
      phone: "+251911880022",
      email: "spec2.epic8@eyobsalon.com",
    },
    create: {
      userId: spec2User.id,
      email: "spec2.epic8@eyobsalon.com",
      firstName: "Hanan",
      lastName: "Secondary",
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 102",
      phone: "+251911880022",
    },
  });

  await prisma.employeeService.upsert({
    where: {
      employeeId_serviceId: {
        employeeId: employee2.id,
        serviceId: hairService.id,
      },
    },
    update: { customDurationMinutes: 60, isQualified: true },
    create: {
      employeeId: employee2.id,
      serviceId: hairService.id,
      customDurationMinutes: 60,
      isQualified: true,
    },
  });

  // Specialist 3 (Kazanchis - Qualified but in Kazanchis)
  const spec3User = await prisma.user.upsert({
    where: { email: "spec3.epic8@eyobsalon.com" },
    update: { role: "EMPLOYEE", branchId: kazanchisBranch.id, password: pwd, phone: "+251911880023" },
    create: {
      email: "spec3.epic8@eyobsalon.com",
      phone: "+251911880023",
      password: pwd,
      firstName: "Marta",
      lastName: "Kazanchis",
      role: "EMPLOYEE",
      branchId: kazanchisBranch.id,
    },
  });

  const employee3 = await prisma.employee.upsert({
    where: { userId: spec3User.id },
    update: {
      branchId: kazanchisBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 301",
      phone: "+251911880023",
      email: "spec3.epic8@eyobsalon.com",
    },
    create: {
      userId: spec3User.id,
      email: "spec3.epic8@eyobsalon.com",
      firstName: "Marta",
      lastName: "Kazanchis",
      branchId: kazanchisBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 301",
      phone: "+251911880023",
    },
  });

  await prisma.employeeService.upsert({
    where: {
      employeeId_serviceId: {
        employeeId: employee3.id,
        serviceId: hairService.id,
      },
    },
    update: { customDurationMinutes: 60, isQualified: true },
    create: {
      employeeId: employee3.id,
      serviceId: hairService.id,
      customDurationMinutes: 60,
      isQualified: true,
    },
  });

  // Specialist 4 (Bole - UNQUALIFIED for Hair Service)
  const spec4User = await prisma.user.upsert({
    where: { email: "spec4.epic8@eyobsalon.com" },
    update: { role: "EMPLOYEE", branchId: boleBranch.id, password: pwd, phone: "+251911880024" },
    create: {
      email: "spec4.epic8@eyobsalon.com",
      phone: "+251911880024",
      password: pwd,
      firstName: "Sara",
      lastName: "Unqualified",
      role: "EMPLOYEE",
      branchId: boleBranch.id,
    },
  });

  const employee4 = await prisma.employee.upsert({
    where: { userId: spec4User.id },
    update: {
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 104",
      phone: "+251911880024",
      email: "spec4.epic8@eyobsalon.com",
    },
    create: {
      userId: spec4User.id,
      email: "spec4.epic8@eyobsalon.com",
      firstName: "Sara",
      lastName: "Unqualified",
      branchId: boleBranch.id,
      status: "ACTIVE",
      isActive: true,
      workstation: "Suite 104",
      phone: "+251911880024",
    },
  });

  // Remove hairService qualification if exists for employee4
  await prisma.employeeService.deleteMany({
    where: {
      employeeId: employee4.id,
      serviceId: hairService.id,
    },
  });

  // Customer
  const customerUser = await prisma.user.upsert({
    where: { email: "customer.epic8@eyobsalon.com" },
    update: { role: "CUSTOMER", password: pwd, phone: "+251911880030" },
    create: {
      email: "customer.epic8@eyobsalon.com",
      phone: "+251911880030",
      password: pwd,
      firstName: "Lydia",
      lastName: "Patron",
      role: "CUSTOMER",
    },
  });

  // 4. Authenticate & Obtain Tokens
  console.log("Authenticating audit actors...");
  const login = async (email: string, role: string) => {
    const res = await postJson("/auth/login", { identifier: email, password: "Password123!", role });
    if (res.data.status !== "success" && !res.data.success) {
      throw new Error(`Failed to login ${email}: ${JSON.stringify(res.data)}`);
    }
    return (res.data.data.tokens?.accessToken || res.data.data.accessToken) as string;
  };

  const ownerToken = await login("owner.epic8@eyobsalon.com", "OWNER");
  const boleAdminToken = await login("admin.bole.epic8@eyobsalon.com", "BRANCH_ADMIN");
  const kazAdminToken = await login("admin.kaz.epic8@eyobsalon.com", "BRANCH_ADMIN");
  const customerToken = await login("customer.epic8@eyobsalon.com", "CUSTOMER");

  const ownerAuth = { Authorization: `Bearer ${ownerToken}` };
  const boleAdminAuth = { Authorization: `Bearer ${boleAdminToken}` };
  const kazAdminAuth = { Authorization: `Bearer ${kazAdminToken}` };
  const customerAuth = { Authorization: `Bearer ${customerToken}` };

  console.log("All actors authenticated.\n");

  // Clean up any stale audit bookings/exceptions for epic8 specialists
  await prisma.bookingItem.deleteMany({
    where: {
      employeeId: { in: [employee1.id, employee2.id, employee3.id, employee4.id] },
    },
  });
  await prisma.scheduleException.deleteMany({
    where: {
      employeeId: { in: [employee1.id, employee2.id, employee3.id, employee4.id] },
    },
  });

  // Unique run identifier for booking numbers
  const runId = Math.floor(1000 + Math.random() * 9000);

  // Helper to create a confirmed booking
  const createConfirmedBooking = async (
    branchId: string,
    employeeId: string,
    startTime: Date,
    bookingNumSuffix: string
  ) => {
    const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);
    const booking = await prisma.booking.create({
      data: {
        bookingNumber: `EYB-${runId}${bookingNumSuffix}`,
        branchId,
        customerId: customerUser.id,
        status: "CONFIRMED",
        totalAmount: 2000,
        depositRequired: 400,
        depositPaid: 400,
        balanceDue: 1600,
        paymentStatus: "DEPOSIT_PAID",
        paymentMethod: "TELEBIRR",
        items: {
          create: [
            {
              serviceId: hairService.id,
              employeeId,
              startTime,
              endTime,
              priceSnapshot: 2000,
              durationSnapshot: 60,
              depositSnapshot: 400,
              serviceTitleSnapshot: "Epic8 Royal Hair Ritual",
              snapshotServiceName: "Epic8 Royal Hair Ritual",
              snapshotPrice: 2000,
              snapshotDurationMinutes: 60,
              snapshotDepositAmount: 400,
              snapshotEmployeeName: "Selam Primary",
              sequenceOrder: 1,
            },
          ],
        },
      },
      include: {
        items: true,
      },
    });
    return booking;
  };

  // =================================================================
  // TEST 1: FRONT-DESK CHECK-IN ENGINE (CONFIRMED -> IN_PROGRESS)
  // =================================================================
  console.log("--- TEST 1: FRONT-DESK CHECK-IN ENGINE ---");
  {
    const today = new Date();
    today.setHours(10, 0, 0, 0);
    const booking1 = await createConfirmedBooking(boleBranch.id, employee1.id, today, "001");

    const checkInRes = await patchJson(`/bookings/${booking1.id}/check-in`, {}, boleAdminAuth);
    const passed =
      checkInRes.status === 200 &&
      (checkInRes.data.status === "success" || checkInRes.data.success === true) &&
      checkInRes.data.data.booking.status === "IN_PROGRESS" &&
      Boolean(checkInRes.data.data.booking.checkedInAt);

    record(
      "TEST 1.1",
      "Front-Desk Check-In",
      passed,
      `Status: ${checkInRes.status}, BookingStatus: ${checkInRes.data.data?.booking?.status}, checkedInAt: ${checkInRes.data.data?.booking?.checkedInAt}`
    );

    // Verify terminal check-in attempt (calling check-in again should fail 400)
    const secondCheckIn = await patchJson(`/bookings/${booking1.id}/check-in`, {}, boleAdminAuth);
    record(
      "TEST 1.2",
      "Repeated Check-In Guard",
      secondCheckIn.status === 400,
      `Status: ${secondCheckIn.status}, Message: ${secondCheckIn.data.message}`
    );
  }

  // =================================================================
  // TEST 2: FRONT-DESK NO-SHOW ENGINE (CONFIRMED -> NO_SHOW)
  // =================================================================
  console.log("\n--- TEST 2: FRONT-DESK NO-SHOW ENGINE ---");
  {
    const today = new Date();
    today.setHours(11, 0, 0, 0);
    const booking2 = await createConfirmedBooking(boleBranch.id, employee1.id, today, "002");

    const noShowRes = await patchJson(
      `/bookings/${booking2.id}/no-show`,
      { reason: "Patron failed to arrive after 30 min grace period" },
      boleAdminAuth
    );

    const passed =
      noShowRes.status === 200 &&
      (noShowRes.data.status === "success" || noShowRes.data.success === true) &&
      noShowRes.data.data.booking.status === "NO_SHOW" &&
      noShowRes.data.data.booking.refundDetermination === "FORFEITED" &&
      Number(noShowRes.data.data.booking.refundAmount) === 0;

    record(
      "TEST 2.1",
      "Front-Desk No-Show Determination",
      passed,
      `Status: ${noShowRes.status}, BookingStatus: ${noShowRes.data.data?.booking?.status}, refundDetermination: ${noShowRes.data.data?.booking?.refundDetermination}, refundAmount: ${noShowRes.data.data?.booking?.refundAmount}`
    );
  }

  // =================================================================
  // TEST 3: CANCELLATION POLICY ENGINE (> 24H vs < 24H CUTOFF)
  // =================================================================
  console.log("\n--- TEST 3: CANCELLATION POLICY ENGINE ---");
  {
    // Scenario 3A: Booking scheduled 48h in future (> 24h cutoff) -> FULL_REFUND
    const futureDate48h = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const booking3A = await createConfirmedBooking(boleBranch.id, employee1.id, futureDate48h, "03A");

    const cancel48hRes = await patchJson(
      `/bookings/${booking3A.id}/cancel`,
      { reason: "Family event scheduled" },
      customerAuth
    );

    const passed3A =
      cancel48hRes.status === 200 &&
      cancel48hRes.data.data.booking.status === "CANCELLED" &&
      cancel48hRes.data.data.booking.refundDetermination === "FULL_REFUND" &&
      Number(cancel48hRes.data.data.booking.refundAmount) === 400;

    record(
      "TEST 3.1",
      "Customer Self-Cancel > 24h (Full Refund)",
      passed3A,
      `Status: ${cancel48hRes.status}, determination: ${cancel48hRes.data.data?.booking?.refundDetermination}, refundAmount: ${cancel48hRes.data.data?.booking?.refundAmount}`
    );

    // Scenario 3B: Booking scheduled 2h in future (< 24h cutoff) -> FORFEITED
    const futureDate2h = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const booking3B = await createConfirmedBooking(boleBranch.id, employee1.id, futureDate2h, "03B");

    const cancel2hRes = await patchJson(
      `/bookings/${booking3B.id}/cancel`,
      { reason: "Sudden headache" },
      customerAuth
    );

    const passed3B =
      cancel2hRes.status === 200 &&
      cancel2hRes.data.data.booking.status === "CANCELLED" &&
      cancel2hRes.data.data.booking.refundDetermination === "FORFEITED" &&
      Number(cancel2hRes.data.data.booking.refundAmount) === 0;

    record(
      "TEST 3.2",
      "Customer Self-Cancel < 24h (Deposit Forfeited)",
      passed3B,
      `Status: ${cancel2hRes.status}, determination: ${cancel2hRes.data.data?.booking?.refundDetermination}, refundAmount: ${cancel2hRes.data.data?.booking?.refundAmount}`
    );
  }

  // =================================================================
  // TEST 4: BRANCH ADMIN EMERGENCY CANCELLATION
  // =================================================================
  console.log("\n--- TEST 4: BRANCH ADMIN EMERGENCY CANCELLATION ---");
  {
    const futureDate1h = new Date(Date.now() + 1 * 60 * 60 * 1000);
    const booking4 = await createConfirmedBooking(boleBranch.id, employee1.id, futureDate1h, "004");

    const adminCancelRes = await patchJson(
      `/bookings/${booking4.id}/cancel`,
      {
        reason: "Salon emergency maintenance",
        refundDetermination: "CREDIT_VOUCHER",
        refundAmount: 400,
      },
      boleAdminAuth
    );

    const passed4 =
      adminCancelRes.status === 200 &&
      adminCancelRes.data.data.booking.status === "CANCELLED" &&
      adminCancelRes.data.data.booking.refundDetermination === "CREDIT_VOUCHER" &&
      adminCancelRes.data.data.booking.cancelledByRole === "BRANCH_ADMIN";

    record(
      "TEST 4.1",
      "Branch Admin Emergency Cancel (Credit Voucher)",
      passed4,
      `Status: ${adminCancelRes.status}, determination: ${adminCancelRes.data.data?.booking?.refundDetermination}, cancelledByRole: ${adminCancelRes.data.data?.booking?.cancelledByRole}`
    );
  }

  // =================================================================
  // TEST 5: SPECIALIST REASSIGNMENT ENGINE
  // =================================================================
  console.log("\n--- TEST 5: SPECIALIST REASSIGNMENT ENGINE ---");
  {
    const tomorrow10am = new Date();
    tomorrow10am.setDate(tomorrow10am.getDate() + 1);
    tomorrow10am.setHours(10, 0, 0, 0);

    const booking5 = await createConfirmedBooking(boleBranch.id, employee1.id, tomorrow10am, "005");
    const itemId = booking5.items[0].id;

    // 5A: Reassign to qualified specialist in same branch (employee2)
    const reassignRes = await patchJson(
      `/bookings/${booking5.id}/reassign`,
      {
        bookingItemId: itemId,
        newEmployeeId: employee2.id,
      },
      boleAdminAuth
    );

    const passed5A =
      reassignRes.status === 200 &&
      (reassignRes.data.status === "success" || reassignRes.data.success === true) &&
      reassignRes.data.data.booking.items[0].employeeId === employee2.id &&
      reassignRes.data.data.booking.items[0].snapshotEmployeeName === `${employee2.firstName} ${employee2.lastName}`;

    record(
      "TEST 5.1",
      "Reassign to Qualified Specialist in Same Branch",
      passed5A,
      `Status: ${reassignRes.status}, Message: ${reassignRes.data?.message}, newEmployeeId: ${reassignRes.data.data?.booking?.items[0]?.employeeId}, snapshotName: ${reassignRes.data.data?.booking?.items[0]?.snapshotEmployeeName}`
    );

    // 5B: Reassign to UNQUALIFIED specialist (employee4) -> 400 Bad Request
    const unqualRes = await patchJson(
      `/bookings/${booking5.id}/reassign`,
      {
        bookingItemId: itemId,
        newEmployeeId: employee4.id,
      },
      boleAdminAuth
    );

    record(
      "TEST 5.2",
      "Reject Reassignment to Unqualified Specialist",
      unqualRes.status === 400,
      `Status: ${unqualRes.status}, Message: ${unqualRes.data.message}`
    );

    // 5C: Cross-Branch Reassignment Violation: Bole Admin tries to reassign to employee3 (in Kazanchis)
    const crossBranchRes = await patchJson(
      `/bookings/${booking5.id}/reassign`,
      {
        bookingItemId: itemId,
        newEmployeeId: employee3.id,
      },
      boleAdminAuth
    );

    record(
      "TEST 5.3",
      "Reject Cross-Branch Specialist Reassignment",
      crossBranchRes.status === 400 || crossBranchRes.status === 403,
      `Status: ${crossBranchRes.status}, Message: ${crossBranchRes.data.message}`
    );
  }

  // =================================================================
  // TEST 6: BRANCH-WIDE SCHEDULE EXCEPTIONS & CONFLICT DETECTION
  // =================================================================
  console.log("\n--- TEST 6: SHIFT EXCEPTIONS & BOOKING CONFLICT ENGINE ---");
  {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 3);
    const targetDateStr = targetDate.toISOString().split("T")[0];

    // Create a confirmed booking on targetDate for employee1
    const bookingDate = new Date(targetDate);
    bookingDate.setHours(14, 0, 0, 0);
    const conflictBooking = await createConfirmedBooking(
      boleBranch.id,
      employee1.id,
      bookingDate,
      "006"
    );

    // Create Schedule Exception (isOff: true) on targetDate for employee1
    const exceptionRes = await postJson(
      `/employees/${employee1.id}/exceptions`,
      {
        date: targetDateStr,
        isOff: true,
        reason: "Medical Emergency",
      },
      boleAdminAuth
    );

    const passed6A =
      exceptionRes.status === 201 &&
      exceptionRes.data.success === true &&
      exceptionRes.data.data.conflictingBookings >= 1 &&
      Array.isArray(exceptionRes.data.data.conflicts);

    record(
      "TEST 6.1",
      "Schedule Exception Creation with Conflict Detection",
      passed6A,
      `Status: ${exceptionRes.status}, conflictingBookings: ${exceptionRes.data.data?.conflictingBookings}, conflictsFound: ${exceptionRes.data.data?.conflicts?.length}`
    );

    const createdExceptionId = exceptionRes.data.data.id || exceptionRes.data.data.exception?.id;

    // Query Branch-Wide Exceptions
    const branchExRes = await getJson(
      `/employees/exceptions?branchId=${boleBranch.id}&date=${targetDateStr}`,
      boleAdminAuth
    );

    const passed6B =
      branchExRes.status === 200 &&
      branchExRes.data.success === true &&
      branchExRes.data.data.some((e: any) => e.id === createdExceptionId);

    record(
      "TEST 6.2",
      "Query Branch-Wide Schedule Exceptions",
      passed6B,
      `Status: ${branchExRes.status}, totalExceptions: ${branchExRes.data.data?.length}`
    );

    // Direct Delete Exception
    const deleteRes = await deleteJson(
      `/employees/exceptions/${createdExceptionId}`,
      boleAdminAuth
    );

    record(
      "TEST 6.3",
      "Direct Delete Schedule Exception",
      deleteRes.status === 200 && deleteRes.data.success === true,
      `Status: ${deleteRes.status}, Success: ${deleteRes.data.success}`
    );

    // Verify deletion
    const reCheckRes = await getJson(
      `/employees/exceptions?branchId=${boleBranch.id}&date=${targetDateStr}`,
      boleAdminAuth
    );
    const isGone = !reCheckRes.data.data.some((e: any) => e.id === createdExceptionId);
    record(
      "TEST 6.4",
      "Verify Schedule Exception Purged",
      isGone,
      `IsGone: ${isGone}`
    );
  }

  // =================================================================
  // AUDIT SUMMARY
  // =================================================================
  console.log("\n=================================================================");
  console.log(" AUDIT SUMMARY & SCORECARD");
  console.log("=================================================================");
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = total - passed;

  console.log(`Total Scenarios: ${total}`);
  console.log(`Passed:          ${passed}`);
  console.log(`Failed:          ${failed}`);

  if (failed > 0) {
    console.error("\nSome scenarios failed! Check details above.");
    process.exit(1);
  } else {
    console.log("\n>>> ALL EPIC 8 OPERATIONS & SHIFTS AUDIT SCENARIOS PASSED! <<<");
  }
}

run()
  .catch((err) => {
    console.error("FATAL AUDIT ERROR:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
