import { apiFetch } from "./api";
import type { AdminAudit, AdminDocument, AdminProject, AdminSummary, User } from "../types";

export type AdminVendor = User & { project_count: number };

export function adminLogin(payload: { email: string; password: string }) {
  return apiFetch<{ access_token: string; token_type: string }>("/api/admin/login", {
    method: "POST", body: JSON.stringify(payload),
  });
}

export const getAdminSummary = () => apiFetch<AdminSummary>("/api/admin/summary");
export const getCustomers = (search: string) => apiFetch<User[]>(`/api/admin/customers?limit=100&search=${encodeURIComponent(search)}`);
export const getVendors = (search: string) => apiFetch<AdminVendor[]>(`/api/admin/vendors?limit=100&search=${encodeURIComponent(search)}`);
export const getProjects = (search: string) => apiFetch<AdminProject[]>(`/api/admin/projects?limit=100&search=${encodeURIComponent(search)}`);
export const getDocuments = (search: string) => apiFetch<AdminDocument[]>(`/api/admin/documents?limit=100&search=${encodeURIComponent(search)}`);
export const getAdminActivity = () => apiFetch<AdminAudit[]>("/api/admin/activity?limit=100");

export function setCustomerActive(id: string | number, is_active: boolean) {
  return apiFetch<User>(`/api/admin/customers/${id}/status`, { method: "PATCH", body: JSON.stringify({ is_active }) });
}

export function setVendorStatus(id: string | number, status: "approved" | "rejected" | "suspended") {
  return apiFetch<AdminVendor>(`/api/admin/vendors/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
}
