import { apiFetch } from "./api";

export type ListingKind = "products" | "services";
export type TransactionKind = "orders" | "bookings" | "rfqs";
export type PublicVendor = { id: string; name: string; description: string | null };
export type Listing = {
  id: string;
  kind: ListingKind;
  vendor: PublicVendor;
  name: string;
  description: string;
  category: string;
  unit: string | null;
  unit_price: string | null;
  currency: string | null;
  stock: string | null;
  available: boolean;
};

export type Transaction = {
  id: string;
  kind: TransactionKind;
  listing_kind: ListingKind;
  listing_id: string;
  listing_name: string;
  vendor_name: string;
  status: string;
  quantity: string | null;
  unit: string | null;
  unit_price: string | null;
  currency: string | null;
  total: string | null;
  location: string;
  contact: string;
  requirements: string | null;
  project_info: string | null;
  notes: string | null;
  preferred_at: string | null;
  vendor_response: string | null;
  quote_amount: string | null;
  quote_currency: string | null;
  created_at: string;
  updated_at: string;
};

const base = "/api/marketplace";
export const transactionNames = { orders: "Orders", bookings: "Service bookings", rfqs: "Quotation requests" };
export const actions = { orders: "Place order", bookings: "Request booking", rfqs: "Request quotation" };
export const listingPath = (kind: ListingKind, id: string) => `/marketplace/${kind}/${encodeURIComponent(id)}`;
export const transactionPath = (kind: TransactionKind, id?: string) =>
  `/transactions/${kind}${id ? `/${id}` : ""}`;
export const getListings = (kind: ListingKind, query: string) =>
  apiFetch<{ items: Listing[]; total: number; categories: string[] }>(`${base}/${kind}?${query}`);
export const getListing = (kind: ListingKind, id: string) =>
  apiFetch<Listing>(`${base}/${kind}/${encodeURIComponent(id)}`);
export const getVendor = (id: string) => apiFetch<PublicVendor>(`${base}/vendors/${encodeURIComponent(id)}`);
export const getTransactions = (kind: TransactionKind, query: string) =>
  apiFetch<Transaction[]>(`${base}${transactionPath(kind)}?${query}`);
export const getTransaction = (kind: TransactionKind, id: string) =>
  apiFetch<Transaction>(`${base}${transactionPath(kind, id)}`);
export const submitTransaction = (kind: TransactionKind, data: Record<string, string>) =>
  apiFetch<Transaction>(`${base}${transactionPath(kind)}`, { method: "POST", body: JSON.stringify(data) });
export const changeTransaction = (kind: TransactionKind, id: string, action: string) =>
  apiFetch<Transaction>(`${base}${transactionPath(kind, id)}/${action}`, { method: "POST" });

export function marketReturn(search: string) {
  const value = new URLSearchParams(search).get("returnTo");
  return value && /^\/marketplace\/(products|services)\/(?:[\w.-]|%[\da-fA-F]{2})+\/checkout\/(orders|bookings|rfqs)$/.test(value)
    ? value : null;
}
