import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";
import type {
  AdminUser,
  AdminUserActionResponse,
  AdminUsersQueryParams,
} from "../types/admin.types";

export async function fetchPendingUsers(params: {
  page?: number;
  search?: string;
}): Promise<PaginatedResponse<AdminUser>> {
  const response = await apiClient.get<PaginatedResponse<AdminUser>>(
    "/admin/users/pending/",
    { params },
  );
  return response.data;
}

export async function fetchAllUsers(
  params: AdminUsersQueryParams,
): Promise<PaginatedResponse<AdminUser>> {
  const cleanParams: Record<string, string | number> = {};
  if (params.page) cleanParams.page = params.page;
  if (params.approval_status) cleanParams.approval_status = params.approval_status;
  if (params.role) cleanParams.role = params.role;
  if (params.search?.trim()) cleanParams.search = params.search.trim();

  const response = await apiClient.get<PaginatedResponse<AdminUser>>(
    "/admin/users/",
    { params: cleanParams },
  );
  return response.data;
}

export async function approveUserAccount(
  userId: string,
): Promise<AdminUserActionResponse> {
  const response = await apiClient.post<AdminUserActionResponse>(
    `/admin/users/${userId}/approve/`,
    {},
  );
  return response.data;
}

export async function rejectUserAccount(
  userId: string,
): Promise<AdminUserActionResponse> {
  const response = await apiClient.post<AdminUserActionResponse>(
    `/admin/users/${userId}/reject/`,
    {},
  );
  return response.data;
}

