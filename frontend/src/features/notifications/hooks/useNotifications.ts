import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/utils/apiError";
import {
  fetchAdminNotificationDetail,
  fetchAdminNotifications,
  retryAdminNotification,
} from "../services/notificationsApi";
import type { AdminNotificationQueryParams } from "../types/notification.types";

export const NOTIFICATION_KEYS = {
  all: ["admin", "notifications"] as const,
  list: (params: AdminNotificationQueryParams) =>
    ["admin", "notifications", "list", params] as const,
  detail: (id: string) => ["admin", "notifications", "detail", id] as const,
};

export function useAdminNotifications(params: AdminNotificationQueryParams = {}) {
  return useQuery({
    queryKey: NOTIFICATION_KEYS.list(params),
    queryFn: () => fetchAdminNotifications(params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminNotificationDetail(id: string | null) {
  return useQuery({
    queryKey: NOTIFICATION_KEYS.detail(id || ""),
    queryFn: () => fetchAdminNotificationDetail(id!),
    enabled: Boolean(id),
  });
}

export function useRetryNotificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => retryAdminNotification(id),
    onSuccess: (res) => {
      toast.success(res.detail || "Failed notification requeued for delivery.");
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.all });
    },
    onError: (err) => {
      toast.error(parseApiError(err, "Unable to retry notification.").message);
    },
  });
}

