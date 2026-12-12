import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";
import type {
  AdminNotification,
  AdminNotificationQueryParams,
  AdminNotificationRetryResponse,
} from "../types/notification.types";

export function buildAdminNotificationQueryParams(
  params: AdminNotificationQueryParams = {},
): Record<string, string | number> {
  const cleanParams: Record<string, string | number> = {};
  if (params.status) cleanParams.status = params.status;
  if (params.notification_type) {
    cleanParams.notification_type = params.notification_type;
  }
  if (params.created_from) cleanParams.created_from = params.created_from;
  if (params.created_to) cleanParams.created_to = params.created_to;
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.ordering) cleanParams.ordering = params.ordering;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;
  return cleanParams;
}

export async function fetchAdminNotifications(
  params: AdminNotificationQueryParams = {},
): Promise<PaginatedResponse<AdminNotification>> {
  const response = await apiClient.get<PaginatedResponse<AdminNotification>>(
    "/admin/notifications/",
    { params: buildAdminNotificationQueryParams(params) },
  );
  return response.data;
}

export async function fetchAdminNotificationDetail(
  id: string,
): Promise<AdminNotification> {
  const response = await apiClient.get<AdminNotification>(
    `/admin/notifications/${id}/`,
  );
  return response.data;
}

export async function retryAdminNotification(
  id: string,
): Promise<AdminNotificationRetryResponse> {
  const response = await apiClient.post<AdminNotificationRetryResponse>(
    `/admin/notifications/${id}/retry/`,
  );
  return response.data;
}

