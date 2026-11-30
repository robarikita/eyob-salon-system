const API_BASE = '/api/v1';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface WaitlistEntryDTO {
  id: string;
  branchId: string;
  serviceId: string;
  preferredEmployeeId?: string | null;
  targetDate: string;
  preferredWindow?: string;
  status: 'WAITING' | 'NOTIFIED' | 'BOOKED' | 'CANCELLED';
  notifiedAt?: string | null;
  createdAt: string;
  branch?: { id: string; name: string };
  service?: { id: string; name: string; amharicName?: string | null };
}

export interface GiftVoucherDTO {
  id: string;
  code: string;
  title: string;
  initialAmount: number;
  remainingBalance: number;
  recipientName?: string | null;
  recipientEmail?: string | null;
  personalMessage?: string | null;
  isActive: boolean;
  expiresAt?: string | null;
  createdAt: string;
}

export interface LoyaltyTransactionDTO {
  id: string;
  points: number;
  type: string;
  description: string;
  createdAt: string;
}

export interface LoyaltySummaryDTO {
  loyaltyPoints: number;
  tier: 'Pearl' | 'Gold' | 'Royal Diamond';
  nextTier: 'Gold' | 'Royal Diamond' | null;
  pointsToNext: number;
  etbValue: number;
  transactions: LoyaltyTransactionDTO[];
  vouchers: GiftVoucherDTO[];
  waitlist: WaitlistEntryDTO[];
}

export const loyaltyApi = {
  async joinWaitlist(data: {
    branchId: string;
    serviceId: string;
    preferredEmployeeId?: string | null;
    targetDate: string;
    preferredWindow?: 'MORNING' | 'AFTERNOON' | 'ANY';
  }): Promise<WaitlistEntryDTO> {
    const res = await fetch(`${API_BASE}/loyalty/waitlist`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || 'Failed to join waitlist');
    }
    const json = await res.json();
    return json.data.entry;
  },

  async cancelWaitlist(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/loyalty/waitlist/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to cancel waitlist entry');
  },

  async getSummary(): Promise<LoyaltySummaryDTO> {
    const res = await fetch(`${API_BASE}/loyalty/summary`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load loyalty summary');
    const json = await res.json();
    return json.data;
  },

  async validateVoucher(code: string): Promise<GiftVoucherDTO> {
    const res = await fetch(`${API_BASE}/loyalty/vouchers/validate`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || 'Invalid gift voucher code');
    }
    const json = await res.json();
    return json.data.voucher;
  },

  async purchaseVoucher(data: {
    title?: string;
    amount: number;
    recipientName?: string;
    recipientEmail?: string;
    personalMessage?: string;
  }): Promise<GiftVoucherDTO> {
    const res = await fetch(`${API_BASE}/loyalty/vouchers/purchase`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || 'Failed to purchase gift voucher');
    }
    const json = await res.json();
    return json.data.voucher;
  },
};

