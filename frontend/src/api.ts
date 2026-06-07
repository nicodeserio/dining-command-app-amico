/**
 * Tiny API client. Reads EXPO_PUBLIC_BACKEND_URL from env and prefixes /api.
 * Tokens are persisted via @/src/utils/storage.
 */
import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";
const API = `${BASE}/api`;

const TOKEN_KEY = "delfino_admin_token";

export async function getToken(): Promise<string | null> {
  return await storage.secureGet<string>(TOKEN_KEY, "");
}

export async function setToken(token: string): Promise<void> {
  await storage.secureSet(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await storage.secureRemove(TOKEN_KEY);
}

async function request<T = any>(
  path: string,
  opts: { method?: string; body?: any; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.auth) {
    const tok = await getToken();
    if (tok) headers.Authorization = `Bearer ${tok}`;
  }
  const res = await fetch(`${API}${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const j = await res.json();
      detail = j.detail || detail;
    } catch {}
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  base: API,
  backend: BASE,
  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; admin_email: string }>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  me: () => request<{ email: string; role: string }>("/auth/me", { auth: true }),
  // Public
  todayMenu: () => request<any>("/menus/today"),
  getAllergens: () => request<{ allergens: any[]; frozen_note: any }>("/meta/allergens"),
  getMenuByDay: (day: number) => request<any>(`/menus/${day}`),
  hotelInfo: () => request<any>("/meta/info"),
  createOrder: (payload: any) => request<any>("/orders", { method: "POST", body: payload }),
  // Admin
  listOrders: (q: { date?: string; table?: string }) => {
    const params = new URLSearchParams();
    if (q.date) params.set("date", q.date);
    if (q.table) params.set("table", q.table);
    const qs = params.toString();
    return request<{ orders: any[]; count: number }>(`/orders${qs ? `?${qs}` : ""}`, { auth: true });
  },
  getOrder: (id: string) => request<any>(`/orders/${id}`, { auth: true }),
  emailOrder: (id: string, to?: string) =>
    request<{ ok: boolean; to: string }>(`/orders/${id}/email`, { method: "POST", body: { to }, auth: true }),
  getSettings: () => request<any>("/admin/settings", { auth: true }),
  updateSettings: (p: any) => request<any>("/admin/settings", { method: "PUT", body: p, auth: true }),
  updateMenu: (day: number, payload: any) =>
    request<any>(`/admin/menus/${day}`, { method: "PUT", body: payload, auth: true }),
  dailySummary: (date: string) =>
    request<any>(`/orders/summary/${date}`, { auth: true }),
  roomsStatus: (date: string) =>
    request<{
      date: string;
      ordered: string[];
      missing: string[];
      unknown: string[];
      total_rooms: number;
      ordered_count: number;
      missing_count: number;
      unknown_count: number;
      total_orders: number;
    }>(`/admin/rooms-status/${date}`, { auth: true }),
  hotelRooms: () => request<{ rooms: string[]; count: number }>("/admin/rooms", { auth: true }),
  // Printing
  printStatus: () => request<any>("/admin/print/status", { auth: true }),
  testPrint: () => request<any>("/admin/print/test", { method: "POST", auth: true }),
  reprintOrder: (id: string) =>
    request<any>(`/admin/orders/${id}/print`, { method: "POST", auth: true }),
  printSummary: (date: string) =>
    request<any>(`/admin/print/summary/${date}`, { method: "POST", auth: true }),
};

export function pdfUrl(orderId: string, token: string): string {
  return `${API}/orders/${orderId}/pdf?token=${encodeURIComponent(token)}`;
}

export function qrUrl(targetUrl?: string): string {
  return `${API}/qr.png${targetUrl ? `?url=${encodeURIComponent(targetUrl)}` : ""}`;
}
