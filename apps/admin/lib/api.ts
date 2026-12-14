'use client';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
const KEY = 'snapprint-admin-token';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function getToken(): string | null {
  return typeof window === 'undefined' ? null : sessionStorage.getItem(KEY);
}

export function signOut() {
  sessionStorage.removeItem(KEY);
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message || res.statusText;
    throw new ApiError(res.status, message);
  }
  return body as T;
}

export async function signIn(email: string, password: string) {
  const res = await call<{ user: { role: string }; tokens: { accessToken: string } }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (res.user.role !== 'admin') throw new ApiError(403, 'This account is not an admin');
  sessionStorage.setItem(KEY, res.tokens.accessToken);
}

export interface Stats {
  ordersByStatus: Record<string, number>;
  revenueCents: number;
  customers: number;
}

export interface AdminOrder {
  id: string;
  status: string;
  quantity: number;
  totalCents: number;
  currency: string;
  createdAt: string;
  providerOrderId: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  failureReason: string | null;
  customer: { email: string; name: string };
  productVariant: { title: string; size: string; catalogItem: { title: string } };
  design: { previewUrl: string | null };
  shippingSnapshot: { recipientName: string; city: string; state: string; country: string } | null;
  events: Array<{ id: string; type: string; payload: Record<string, unknown>; createdAt: string }>;
}

export const getStats = () => call<Stats>('/admin/stats');
export const getOrders = (status: string, skip: number) =>
  call<{ total: number; orders: AdminOrder[] }>(
    `/admin/orders?take=25&skip=${skip}${status ? `&status=${encodeURIComponent(status)}` : ''}`,
  );
export const retryOrder = (id: string) => call<{ ok: true }>(`/admin/orders/${id}/retry`, { method: 'POST' });
