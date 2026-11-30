export interface ConsultationRequest {
  hairType: string;
  hairConcern: string;
  skinType: string;
  skinGoal: string;
  occasion: 'EVERYDAY' | 'BRIDAL' | 'EVENT' | 'RECOVERY';
  budgetTier: 'ESSENTIAL' | 'SIGNATURE' | 'ROYAL';
  notes?: string;
}

export interface ConsultationRecommendation {
  packageTitleEn: string;
  packageTitleAm: string;
  recommendedServices: Array<{
    id: string;
    name: string;
    amharicName?: string | null;
    category: string;
    durationMinutes: number;
    price: number;
    imageUrl?: string | null;
    reasonEn: string;
    reasonAm: string;
  }>;
  recommendedSpecialist: {
    id: string;
    name: string;
    amharicName?: string | null;
    ritualTitle: string;
    branchId: string;
    branchName: string;
  } | null;
  totalDurationMinutes: number;
  totalPrice: number;
  bookUrl: string;
}

export const consultationApi = {
  async recommend(data: ConsultationRequest): Promise<ConsultationRecommendation> {
    const res = await fetch('/api/v1/consultation/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || 'Failed to generate beauty prescription');
    }
    const json = await res.json();
    return json.data;
  },
};

