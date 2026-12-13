import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  extractMasonryItems,
  getMasonryItem,
  listMasonryItems,
  reviewMasonryItem,
} from "../services/masonry";
import type { MasonryItemStatus, ReviewPayload } from "../types";

const itemsKey = (projectId?: string) => ["projects", projectId, "masonry"];

export function useMasonryItems(
  projectId: string | undefined,
  status?: MasonryItemStatus,
) {
  return useQuery({
    queryKey: [...itemsKey(projectId), "list", status ?? "all"],
    queryFn: () => listMasonryItems(projectId!, status),
    enabled: Boolean(projectId),
  });
}

export function useMasonryItem(
  projectId: string | undefined,
  itemId: string | undefined,
) {
  return useQuery({
    queryKey: [...itemsKey(projectId), "item", itemId],
    queryFn: () => getMasonryItem(projectId!, itemId!),
    enabled: Boolean(projectId && itemId),
  });
}

// After any change, refresh the lists, the item, the activity log and the estimate
// (the estimate page tells the user to re-run it after reviewing).
function useRefreshAfterChange(projectId: string) {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: itemsKey(projectId) });
    await queryClient.invalidateQueries({ queryKey: ["projects", projectId, "activity"] });
  };
}

export function useExtractMasonry(projectId: string) {
  const refresh = useRefreshAfterChange(projectId);
  return useMutation({
    mutationFn: () => extractMasonryItems(projectId),
    onSuccess: refresh,
  });
}

export function useReviewMasonryItem(projectId: string) {
  const refresh = useRefreshAfterChange(projectId);
  return useMutation({
    mutationFn: ({ itemId, payload }: { itemId: string; payload: ReviewPayload }) =>
      reviewMasonryItem(projectId, itemId, payload),
    onSuccess: refresh,
  });
}
