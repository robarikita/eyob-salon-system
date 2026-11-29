const API_BASE = '/api/v1';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface BiDashboardData {
  range: '7d' | '30d' | '90d' | '12m';
  kpis: {
    totalRevenue: number;
    revenueDeltaPct: number;
    verifiedDeposits: number;
    depositsDeltaPct: number;
    pendingDepositValue: number;
    completedAppointments: number;
    completedDeltaPct: number;
    cancellationRate: number;
    avgTicketValue: number;
    totalBookings: number;
  };
  trend: Array<{
    date: string;
    label: string;
    revenue: number;
    deposits: number;
    bookings: number;
  }>;
  specialistLeaderboard: Array<{
    id: string;
    name: string;
    branchName: string;
    completedBookings: number;
    totalBookings: number;
    revenueGenerated: number;
    avgRating: number | null;
    reviewCount: number;
    bookedHours: number;
    scheduledHours: number;
    utilizationPct: number;
  }>;
  heatmap: {
    days: string[];
    hours: Array<{ hour24: number; label: string }>;
    maxCount: number;
    cells: number[][];
  };
  branchComparison: Array<{
    id: string;
    name: string;
    revenue: number;
    verifiedDeposits: number;
    depositCollectionRate: number;
    bookingCount: number;
    completedCount: number;
    topService: string;
  }>;
  retention: {
    newCustomers: number;
    returningCustomers: number;
    retentionRatePct: number;
    retention30dPct: number;
    retention60dPct: number;
    retention90dPct: number;
    topRepeatClients: Array<{
      id: string;
      name: string;
      phone: string;
      visits: number;
      totalSpent: number;
    }>;
  };
}

export const analyticsApi = {
  async getBiDashboard(params?: { range?: string; branchId?: string }): Promise<BiDashboardData> {
    const search = new URLSearchParams();
    if (params?.range) search.append('range', params.range);
    if (params?.branchId && params.branchId !== 'all') search.append('branchId', params.branchId);

    const res = await fetch(`${API_BASE}/admin/analytics/bi?${search.toString()}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.message || `Failed to load analytics (HTTP ${res.status})`);
    }
    const json = await res.json();
    return json.data;
  },
};

