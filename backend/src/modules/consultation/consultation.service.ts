import prisma from "../../utils/prisma";

export interface ConsultationInput {
  hairType: string;
  hairConcern: string;
  skinType: string;
  skinGoal: string;
  occasion: "EVERYDAY" | "BRIDAL" | "EVENT" | "RECOVERY";
  budgetTier: "ESSENTIAL" | "SIGNATURE" | "ROYAL";
  notes?: string;
}

export class ConsultationService {
  static async recommend(input: ConsultationInput) {
    const [services, employees, branches] = await Promise.all([
      prisma.service.findMany({
        where: { isActive: true, approvalStatus: "APPROVED" },
        include: { serviceCategory: true },
        orderBy: { basePrice: "asc" },
      }),
      prisma.employee.findMany({
        where: { status: "ACTIVE", isActive: true },
        include: {
          branch: { select: { id: true, name: true } },
          services: { select: { serviceId: true } },
        },
      }),
      prisma.branch.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        take: 1,
      }),
    ]);

    const keywords: string[] = [];
    if (input.occasion === "BRIDAL") {
      keywords.push("bridal", "makeup", "updo", "henna", "manicure", "pedicure", "glow");
    } else if (input.occasion === "EVENT") {
      keywords.push("makeup", "silk", "blowout", "styling", "lash", "glam");
    } else if (input.occasion === "RECOVERY") {
      keywords.push("keratin", "treatment", "oil", "scalp", "spa", "repair", "hydration");
    } else {
      keywords.push("hair", "facial", "nail", "styling", "care");
    }

    if (input.hairConcern) keywords.push(input.hairConcern.toLowerCase());
    if (input.skinGoal) keywords.push(input.skinGoal.toLowerCase());
    if (input.notes) keywords.push(...input.notes.toLowerCase().split(/\s+/).slice(0, 6));

    const scoredServices = services.map((srv) => {
      const hay = `${srv.name} ${srv.category || ""} ${srv.serviceCategory?.name || ""} ${srv.description || ""}`.toLowerCase();
      let score = 10;
      for (const kw of keywords) {
        if (kw && hay.includes(kw)) score += 15;
      }

      const price = Number(srv.basePrice || 0);
      if (input.budgetTier === "ESSENTIAL" && price <= 1500) score += 8;
      if (input.budgetTier === "SIGNATURE" && price >= 1000 && price <= 3500) score += 8;
      if (input.budgetTier === "ROYAL" && price >= 2500) score += 10;

      const reasonEn =
        input.occasion === "BRIDAL"
          ? `Curated for Bridal radiance — complements ${input.hairType.toLowerCase()} hair & ${input.skinType.toLowerCase()} skin.`
          : `Tailored for ${input.hairConcern.toLowerCase()} & ${input.skinGoal.toLowerCase()} goals (${input.budgetTier.toLowerCase()} tier).`;
      const reasonAm =
        input.occasion === "BRIDAL"
          ? `ለሠርግ ውበት ተመርጧል — ለ${input.hairType} ፀጉር እና ${input.skinType} ቆዳ ተስማሚ።`
          : `ለ${input.hairConcern} እና ${input.skinGoal} ፍላጎትዎ የተመረጠ ልዩ አገልግሎት።`;

      return {
        service: srv,
        score,
        reasonEn,
        reasonAm,
      };
    });

    scoredServices.sort((a, b) => b.score - a.score);
    const targetCount = input.occasion === "BRIDAL" || input.occasion === "EVENT" ? 4 : 3;
    const recommended = scoredServices.slice(0, targetCount).map((item) => ({
      id: item.service.id,
      name: item.service.name,
      amharicName: item.service.amharicName,
      category: item.service.category || item.service.serviceCategory?.name || "Ritual",
      durationMinutes: item.service.durationMinutes,
      price: Number(item.service.basePrice),
      imageUrl: item.service.imageUrl,
      reasonEn: item.reasonEn,
      reasonAm: item.reasonAm,
    }));

    // Match best specialist
    const recIds = new Set(recommended.map((r) => r.id));
    let bestSpecialist = employees[0] || null;
    let bestMatchCount = -1;
    for (const emp of employees) {
      const matchCount = (emp.services || []).filter((es) => recIds.has(es.serviceId)).length;
      if (matchCount > bestMatchCount) {
        bestMatchCount = matchCount;
        bestSpecialist = emp;
      }
    }

    const totalDurationMinutes = recommended.reduce((s, r) => s + r.durationMinutes, 0);
    const totalPrice = recommended.reduce((s, r) => s + r.price, 0);
    const defaultBranchId = bestSpecialist?.branchId || branches[0]?.id || "";

    return {
      packageTitleEn:
        input.occasion === "BRIDAL"
          ? "Royal Ethiopian Bridal Suite"
          : input.occasion === "EVENT"
          ? "Gala & Red-Carpet Glam Prescription"
          : input.occasion === "RECOVERY"
          ? "Deep Botanical Repair Ritual"
          : "Signature Everyday Radiance",
      packageTitleAm:
        input.occasion === "BRIDAL"
          ? "የሙሽራ ልዩ የውበት ጥቅል"
          : input.occasion === "EVENT"
          ? "የበዓል እና የዝግጅት ልዩ ውበት"
          : input.occasion === "RECOVERY"
          ? "የፀጉር እና ቆዳ ጤናማ እንክብካቤ"
          : "ዕለታዊ ልዩ ውበት",
      recommendedServices: recommended,
      recommendedSpecialist: bestSpecialist
        ? {
            id: bestSpecialist.id,
            name: `${bestSpecialist.firstName} ${bestSpecialist.lastName}`.trim(),
            amharicName: bestSpecialist.amharicName,
            ritualTitle: bestSpecialist.ritualTitle || "Senior Specialist",
            branchId: bestSpecialist.branchId,
            branchName: bestSpecialist.branch?.name || "",
          }
        : null,
      totalDurationMinutes,
      totalPrice,
      bookUrl: `/book?${new URLSearchParams({
        ...(defaultBranchId ? { branchId: defaultBranchId } : {}),
        ...(recommended[0]?.id ? { serviceId: recommended[0].id } : {}),
        ...(bestSpecialist?.id ? { specialistId: bestSpecialist.id } : {}),
      }).toString()}`,
    };
  }
}

