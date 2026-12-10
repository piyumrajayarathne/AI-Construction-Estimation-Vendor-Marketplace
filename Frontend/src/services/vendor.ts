import { apiFetch } from "./api";
import type { VendorDashboard, VendorProduct, VendorProfile, VendorService } from "../types";

export type ProductPayload = Omit<VendorProduct, "id" | "vendor_id" | "created_at" | "updated_at">;
export type ServicePayload = Omit<VendorService, "id" | "vendor_id" | "created_at" | "updated_at">;

export const getVendorDashboard = () => apiFetch<VendorDashboard>("/api/vendor/dashboard");
export const getVendorProfile = () => apiFetch<VendorProfile>("/api/vendor/profile");
export const updateVendorProfile = (payload: Partial<VendorProfile>) =>
  apiFetch<VendorProfile>("/api/vendor/profile", { method: "PATCH", body: JSON.stringify(payload) });
export const getVendorProducts = (search = "", category = "") => {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  return apiFetch<VendorProduct[]>(`/api/vendor/products${params.size ? `?${params}` : ""}`);
};
export const saveVendorProduct = (payload: Partial<ProductPayload>, id?: string) =>
  apiFetch<VendorProduct>(id ? `/api/vendor/products/${id}` : "/api/vendor/products", {
    method: id ? "PATCH" : "POST", body: JSON.stringify(payload),
  });
export const deleteVendorProduct = (id: string) =>
  apiFetch<void>(`/api/vendor/products/${id}`, { method: "DELETE" });
export const getVendorServices = (search = "", category = "") => {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  return apiFetch<VendorService[]>(`/api/vendor/services${params.size ? `?${params}` : ""}`);
};
export const saveVendorService = (payload: Partial<ServicePayload>, id?: string) =>
  apiFetch<VendorService>(id ? `/api/vendor/services/${id}` : "/api/vendor/services", {
    method: id ? "PATCH" : "POST", body: JSON.stringify(payload),
  });
export const deleteVendorService = (id: string) =>
  apiFetch<void>(`/api/vendor/services/${id}`, { method: "DELETE" });
