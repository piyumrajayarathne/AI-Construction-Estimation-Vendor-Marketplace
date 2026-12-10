import type {
  ExtractionSummary,
  MasonryItem,
  MasonryItemStatus,
  ReviewPayload,
} from "../types";
import { apiFetch } from "./api";

const base = (projectId: string) => `/api/projects/${projectId}/masonry`;

export function listMasonryItems(
  projectId: string,
  status?: MasonryItemStatus,
): Promise<MasonryItem[]> {
  const query = status ? `?status=${status}` : "";
  return apiFetch<MasonryItem[]>(`${base(projectId)}/items${query}`);
}

export function getMasonryItem(
  projectId: string,
  itemId: string,
): Promise<MasonryItem> {
  return apiFetch<MasonryItem>(`${base(projectId)}/items/${itemId}`);
}

export function extractMasonryItems(
  projectId: string,
): Promise<ExtractionSummary> {
  return apiFetch<ExtractionSummary>(`${base(projectId)}/extract`, {
    method: "POST",
  });
}

export function reviewMasonryItem(
  projectId: string,
  itemId: string,
  payload: ReviewPayload,
): Promise<MasonryItem> {
  return apiFetch<MasonryItem>(`${base(projectId)}/items/${itemId}/review`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
