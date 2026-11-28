import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("=================================================================");
  console.log(" EYOB WOMEN BEAUTY SALON — PUBLIC DEMO SEEDER");
  console.log("=================================================================\n");

  // 1. Upsert 2 Luxury Branches
  const boleBranch = await prisma.branch.upsert({
    where: { slug: "eyob-salon-bole" },
    update: {
      name: "Eyob Salon — Bole",
      isActive: true,
      cancellationCutoffHours: 24,
      slotBufferMinutes: 15,
    },
    create: {
      name: "Eyob Salon — Bole",
      slug: "eyob-salon-bole",
      phoneNumber: "+251911700100",
      addressLine: "Bole Medhanialem, Atlas Luxury Plaza",
      city: "Addis Ababa",
      isActive: true,
      cancellationCutoffHours: 24,
      slotBufferMinutes: 15,
    },
  });

  const kazanchisBranch = await prisma.branch.upsert({
    where: { slug: "eyob-salon-kazanchis" },
    update: {
      name: "Eyob Salon — Kazanchis",
      isActive: true,
      cancellationCutoffHours: 24,
      slotBufferMinutes: 15,
    },
    create: {
      name: "Eyob Salon — Kazanchis",
      slug: "eyob-salon-kazanchis",
      phoneNumber: "+251911700200",
      addressLine: "Kazanchis UNECA Avenue, Suite 204",
      city: "Addis Ababa",
      isActive: true,
      cancellationCutoffHours: 24,
      slotBufferMinutes: 15,
    },
  });

  // Ensure 7-day branch hours exist for both branches
  for (const branch of [boleBranch, kazanchisBranch]) {
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
      await prisma.branchHours.upsert({
        where: {
          branchId_dayOfWeek: {
            branchId: branch.id,
            dayOfWeek,
          },
        },
        update: {
          openTime: "08:30",
          closeTime: "20:30",
          isClosed: false,
        },
        create: {
          branchId: branch.id,
          dayOfWeek,
          openTime: "08:30",
          closeTime: "20:30",
          isClosed: false,
        },
      });
    }
  }
  console.log(`✓ Branches ready: ${boleBranch.name}, ${kazanchisBranch.name}`);

  // 2. Demo Accounts
  const ownerPassword = await bcrypt.hash("Owner@123", 10);
  const adminPassword = await bcrypt.hash("Admin@123", 10);
  const staffPassword = await bcrypt.hash("Staff@123", 10);
  const customerPassword = await bcrypt.hash("Customer@123", 10);

  await prisma.user.upsert({
    where: { email: "owner@eyobsalon.com" },
    update: {
      password: ownerPassword,
      role: UserRole.OWNER,
      firstName: "Eyob",
      lastName: "Director",
      branchId: null,
    },
    create: {
      email: "owner@eyobsalon.com",
      phone: "+251911700001",
      password: ownerPassword,
      firstName: "Eyob",
      lastName: "Director",
      role: UserRole.OWNER,
      branchId: null,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin.bole@eyobsalon.com" },
    update: {
      password: adminPassword,
      role: UserRole.BRANCH_ADMIN,
      branchId: boleBranch.id,
      firstName: "Mahlet",
      lastName: "Bole",
    },
    create: {
      email: "admin.bole@eyobsalon.com",
      phone: "+251911700002",
      password: adminPassword,
      firstName: "Mahlet",
      lastName: "Bole",
      role: UserRole.BRANCH_ADMIN,
      branchId: boleBranch.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "admin.kazanchis@eyobsalon.com" },
    update: {
      password: adminPassword,
      role: UserRole.BRANCH_ADMIN,
      branchId: kazanchisBranch.id,
      firstName: "Rahel",
      lastName: "Kazanchis",
    },
    create: {
      email: "admin.kazanchis@eyobsalon.com",
      phone: "+251911700003",
      password: adminPassword,
      firstName: "Rahel",
      lastName: "Kazanchis",
      role: UserRole.BRANCH_ADMIN,
      branchId: kazanchisBranch.id,
    },
  });

  const demoCustomer = await prisma.user.upsert({
    where: { email: "customer@eyobsalon.com" },
    update: {
      password: customerPassword,
      role: UserRole.CUSTOMER,
      firstName: "Lydia",
      lastName: "Tadesse",
    },
    create: {
      email: "customer@eyobsalon.com",
      phone: "+251911700010",
      password: customerPassword,
      firstName: "Lydia",
      lastName: "Tadesse",
      role: UserRole.CUSTOMER,
    },
  });
  console.log("✓ Demo accounts ready (Owner, Bole Admin, Kazanchis Admin, Customer)");

  // 3. Luxury Service Catalog
  const categoriesData = [
    { name: "Hair Couture", nameAm: "የፀጉር ውበት", slug: "demo-hair-couture" },
    { name: "Bridal & Makeup", nameAm: "የሙሽራ እና ሜካፕ", slug: "demo-bridal-makeup" },
    { name: "Skin & Facial", nameAm: "የቆዳ እንክብካቤ", slug: "demo-skin-facial" },
    { name: "Nail Artistry", nameAm: "የጥፍር ውበት", slug: "demo-nail-artistry" },
  ];

  const categoriesMap: Record<string, string> = {};
  for (const cat of categoriesData) {
    const c = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, nameAm: cat.nameAm, isActive: true },
      create: { name: cat.name, nameAm: cat.nameAm, slug: cat.slug, isActive: true },
    });
    categoriesMap[cat.slug] = c.id;
  }

  const servicesData = [
    {
      code: "DEMO-HAIR-01",
      name: "Silk Press & Keratin",
      amharicName: "ሲልክ ፕሬስ እና ኬራቲን",
      slug: "demo-silk-press-keratin",
      categorySlug: "demo-hair-couture",
      basePrice: 3200,
      depositAmount: 600,
      durationMinutes: 90,
      branchId: boleBranch.id,
    },
    {
      code: "DEMO-BRIDAL-01",
      name: "Royal Bridal Glam",
      amharicName: "የሙሽራ ሜካፕ",
      slug: "demo-royal-bridal-glam",
      categorySlug: "demo-bridal-makeup",
      basePrice: 8500,
      depositAmount: 2000,
      durationMinutes: 120,
      branchId: boleBranch.id,
    },
    {
      code: "DEMO-SKIN-01",
      name: "24K Gold Facial",
      amharicName: "የወርቅ ፊት እንክብካቤ",
      slug: "demo-24k-gold-facial",
      categorySlug: "demo-skin-facial",
      basePrice: 4000,
      depositAmount: 800,
      durationMinutes: 60,
      branchId: boleBranch.id,
    },
    {
      code: "DEMO-NAIL-01",
      name: "Luxury Gel Manicure",
      amharicName: "ጄል ማኒኪዩር",
      slug: "demo-luxury-gel-manicure",
      categorySlug: "demo-nail-artistry",
      basePrice: 1800,
      depositAmount: 400,
      durationMinutes: 60,
      branchId: kazanchisBranch.id,
    },
  ];

  const seededServices: any[] = [];
  for (const s of servicesData) {
    const svc = await prisma.service.upsert({
      where: { code: s.code },
      update: {
        name: s.name,
        amharicName: s.amharicName,
        basePrice: s.basePrice,
        depositAmount: s.depositAmount,
        durationMinutes: s.durationMinutes,
        categoryId: categoriesMap[s.categorySlug],
        branchId: s.branchId,
        isActive: true,
        approvalStatus: "APPROVED",
      },
      create: {
        code: s.code,
        name: s.name,
        amharicName: s.amharicName,
        slug: s.slug,
        basePrice: s.basePrice,
        depositAmount: s.depositAmount,
        durationMinutes: s.durationMinutes,
        categoryId: categoriesMap[s.categorySlug],
        branchId: s.branchId,
        isActive: true,
        approvalStatus: "APPROVED",
      },
    });
    seededServices.push(svc);

    // Enable service on both branches for seamless demoing
    for (const branch of [boleBranch, kazanchisBranch]) {
      await prisma.branchService.upsert({
        where: {
          branchId_serviceId: {
            branchId: branch.id,
            serviceId: svc.id,
          },
        },
        update: {
          customPrice: s.basePrice,
          requiredDeposit: s.depositAmount,
          isActive: true,
        },
        create: {
          branchId: branch.id,
          serviceId: svc.id,
          customPrice: s.basePrice,
          requiredDeposit: s.depositAmount,
          isActive: true,
        },
      });
    }
  }
  console.log(`✓ Luxury service catalog seeded (${seededServices.length} rituals)`);

  // 4. 3 Specialists with 09:00-19:00 Weekly Schedules & Qualifications
  const specialistsSpec = [
    {
      email: "selamawit@eyobsalon.com",
      phone: "+251911700021",
      firstName: "Selamawit",
      lastName: "Bekele",
      amharicName: "ሰላማዊት በቀለ",
      ritualTitle: "Master Hair Couture",
      workstation: "Suite A1",
      branchId: boleBranch.id,
    },
    {
      email: "hanan@eyobsalon.com",
      phone: "+251911700022",
      firstName: "Hanan",
      lastName: "Tesfaye",
      amharicName: "ሀናን ተስፋዬ",
      ritualTitle: "Bridal & Skin Director",
      workstation: "Suite A2",
      branchId: boleBranch.id,
    },
    {
      email: "tigist@eyobsalon.com",
      phone: "+251911700023",
      firstName: "Tigist",
      lastName: "Alemu",
      amharicName: "ትግስት አለሙ",
      ritualTitle: "Senior Nail & Facial",
      workstation: "Suite K1",
      branchId: kazanchisBranch.id,
    },
  ];

  const seededEmployees: any[] = [];
  for (const sp of specialistsSpec) {
    const spUser = await prisma.user.upsert({
      where: { email: sp.email },
      update: {
        password: staffPassword,
        role: UserRole.EMPLOYEE,
        branchId: sp.branchId,
        firstName: sp.firstName,
        lastName: sp.lastName,
      },
      create: {
        email: sp.email,
        phone: sp.phone,
        password: staffPassword,
        firstName: sp.firstName,
        lastName: sp.lastName,
        role: UserRole.EMPLOYEE,
        branchId: sp.branchId,
      },
    });

    const emp = await prisma.employee.upsert({
      where: { userId: spUser.id },
      update: {
        firstName: sp.firstName,
        lastName: sp.lastName,
        amharicName: sp.amharicName,
        ritualTitle: sp.ritualTitle,
        workstation: sp.workstation,
        branchId: sp.branchId,
        status: "ACTIVE",
        isActive: true,
        phone: sp.phone,
        email: sp.email,
      },
      create: {
        userId: spUser.id,
        firstName: sp.firstName,
        lastName: sp.lastName,
        amharicName: sp.amharicName,
        ritualTitle: sp.ritualTitle,
        workstation: sp.workstation,
        branchId: sp.branchId,
        status: "ACTIVE",
        isActive: true,
        phone: sp.phone,
        email: sp.email,
      },
    });
    seededEmployees.push(emp);

    // Weekly Schedule: 09:00 - 19:00
    for (let dow = 0; dow <= 6; dow++) {
      await prisma.employeeSchedule.upsert({
        where: {
          employeeId_dayOfWeek: {
            employeeId: emp.id,
            dayOfWeek: dow,
          },
        },
        update: {
          startTime: "09:00",
          endTime: "19:00",
          isWorking: true,
        },
        create: {
          employeeId: emp.id,
          dayOfWeek: dow,
          startTime: "09:00",
          endTime: "19:00",
          isWorking: true,
        },
      });
    }

    // Qualify specialist for all 4 demo services
    for (const svc of seededServices) {
      await prisma.employeeService.upsert({
        where: {
          employeeId_serviceId: {
            employeeId: emp.id,
            serviceId: svc.id,
          },
        },
        update: { isQualified: true },
        create: {
          employeeId: emp.id,
          serviceId: svc.id,
          isQualified: true,
        },
      });
    }
  }
  console.log("✓ 3 Specialists seeded with 09:00–19:00 schedules & qualifications");

  // 5. 2 Sample CONFIRMED Bookings for Today (EYB-10101 & EYB-10102)
  const todayBase = new Date();
  const slot1Start = new Date(todayBase);
  slot1Start.setHours(11, 0, 0, 0);
  const slot1End = new Date(slot1Start.getTime() + 90 * 60 * 1000);

  const slot2Start = new Date(todayBase);
  slot2Start.setHours(14, 30, 0, 0);
  const slot2End = new Date(slot2Start.getTime() + 60 * 60 * 1000);

  const selamawit = seededEmployees[0];
  const hanan = seededEmployees[1];
  const hairSvc = seededServices[0];
  const facialSvc = seededServices[2];

  // Clean up previous demo bookings if re-seeding
  await prisma.booking.deleteMany({
    where: { bookingNumber: { in: ["EYB-10101", "EYB-10102"] } },
  });

  await prisma.booking.create({
    data: {
      bookingNumber: "EYB-10101",
      branchId: boleBranch.id,
      customerId: demoCustomer.id,
      status: "CONFIRMED",
      totalAmount: hairSvc.basePrice,
      depositRequired: hairSvc.depositAmount,
      depositPaid: hairSvc.depositAmount,
      balanceDue: Number(hairSvc.basePrice) - Number(hairSvc.depositAmount),
      paymentStatus: "DEPOSIT_PAID",
      paymentMethod: "TELEBIRR",
      notes: "VIP demo reservation",
      items: {
        create: [
          {
            serviceId: hairSvc.id,
            employeeId: selamawit.id,
            startTime: slot1Start,
            endTime: slot1End,
            priceSnapshot: hairSvc.basePrice,
            durationSnapshot: hairSvc.durationMinutes,
            depositSnapshot: hairSvc.depositAmount,
            serviceTitleSnapshot: hairSvc.name,
            snapshotServiceName: hairSvc.name,
            snapshotPrice: hairSvc.basePrice,
            snapshotDurationMinutes: hairSvc.durationMinutes,
            snapshotDepositAmount: hairSvc.depositAmount,
            snapshotEmployeeName: `${selamawit.firstName} ${selamawit.lastName}`,
            sequenceOrder: 1,
          },
        ],
      },
    },
  });

  await prisma.booking.create({
    data: {
      bookingNumber: "EYB-10102",
      branchId: boleBranch.id,
      customerId: demoCustomer.id,
      status: "CONFIRMED",
      totalAmount: facialSvc.basePrice,
      depositRequired: facialSvc.depositAmount,
      depositPaid: facialSvc.depositAmount,
      balanceDue: Number(facialSvc.basePrice) - Number(facialSvc.depositAmount),
      paymentStatus: "DEPOSIT_PAID",
      paymentMethod: "CHAPA",
      notes: "Afternoon glow session",
      items: {
        create: [
          {
            serviceId: facialSvc.id,
            employeeId: hanan.id,
            startTime: slot2Start,
            endTime: slot2End,
            priceSnapshot: facialSvc.basePrice,
            durationSnapshot: facialSvc.durationMinutes,
            depositSnapshot: facialSvc.depositAmount,
            serviceTitleSnapshot: facialSvc.name,
            snapshotServiceName: facialSvc.name,
            snapshotPrice: facialSvc.basePrice,
            snapshotDurationMinutes: facialSvc.durationMinutes,
            snapshotDepositAmount: facialSvc.depositAmount,
            snapshotEmployeeName: `${hanan.firstName} ${hanan.lastName}`,
            sequenceOrder: 1,
          },
        ],
      },
    },
  });

  console.log("✓ Sample bookings EYB-10101 & EYB-10102 created for today\n");
  console.log("-----------------------------------------------------------------");
  console.log(" DEMO CREDENTIALS:");
  console.log("   Owner:           owner@eyobsalon.com / Owner@123");
  console.log("   Bole Admin:      admin.bole@eyobsalon.com / Admin@123");
  console.log("   Kazanchis Admin: admin.kazanchis@eyobsalon.com / Admin@123");
  console.log("   Specialists:     selamawit@eyobsalon.com / Staff@123");
  console.log("                    hanan@eyobsalon.com / Staff@123");
  console.log("                    tigist@eyobsalon.com / Staff@123");
  console.log("   Customer:        customer@eyobsalon.com / Customer@123");
  console.log("-----------------------------------------------------------------");
}

main()
  .catch((e) => {
    console.error("Demo seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
