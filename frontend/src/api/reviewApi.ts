const API_BASE = '/api/v1';

function getAuthHeaders(): HeadersInit {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('eyob_auth_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export interface VerifiedReviewDTO {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerName: string;
  serviceId?: string | null;
  serviceName: string;
  serviceNameAm?: string | null;
  employeeId?: string | null;
  specialistName: string;
  branchId?: string | null;
  branchName: string;
}

export interface ReviewsResponse {
  reviews: VerifiedReviewDTO[];
  averageRating: number;
  totalReviews: number;
}

export const reviewApi = {
  async listReviews(params?: {
    branchId?: string;
    serviceId?: string;
    employeeId?: string;
    limit?: number;
  }): Promise<ReviewsResponse> {
    const query = new URLSearchParams();
    if (params?.branchId && params.branchId !== 'all') query.append('branchId', params.branchId);
    if (params?.serviceId) query.append('serviceId', params.serviceId);
    if (params?.employeeId) query.append('employeeId', params.employeeId);
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${API_BASE}/reviews?${query.toString()}`);
    if (!res.ok) {
      return { reviews: [], averageRating: 0, totalReviews: 0 };
    }
    const json = await res.json();
    return json.data || { reviews: [], averageRating: 0, totalReviews: 0 };
  },

  async createReview(data: {
    bookingItemId: string;
    rating: number;
    comment?: string;
  }): Promise<any> {
    const res = await fetch(`${API_BASE}/reviews`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw new Error(err?.message || `Failed to submit review (${res.status})`);
    }
    const json = await res.json();
    return json.data?.review;
  },
};

