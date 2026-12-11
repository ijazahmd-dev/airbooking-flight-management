import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { parseApiError } from "@/utils/apiError";
import {
  approveUserAccount,
  fetchAllUsers,
  fetchPendingUsers,
  rejectUserAccount,
} from "../services/adminUsersApi";
import type { AdminUsersQueryParams } from "../types/admin.types";
import { ADMIN_DASHBOARD_KEYS } from "./useAdminDashboard";

export const ADMIN_USERS_KEYS = {
  all: ["admin", "users"] as const,
  pending: (params: { page?: number; search?: string }) =>
    ["admin", "users", "pending", params] as const,
  list: (params: AdminUsersQueryParams) =>
    ["admin", "users", "list", params] as const,
};

export function usePendingUsers(params: { page?: number; search?: string }) {
  return useQuery({
    queryKey: ADMIN_USERS_KEYS.pending(params),
    queryFn: () => fetchPendingUsers(params),
  });
}

export function useAllUsers(params: AdminUsersQueryParams) {
  return useQuery({
    queryKey: ADMIN_USERS_KEYS.list(params),
    queryFn: () => fetchAllUsers(params),
  });
}

export function useApproveUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: approveUserAccount,
    onSuccess: (data) => {
      toast.success(data.detail);
      void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to approve user.");
      toast.error(parsed.message);
    },
  });
}

export function useRejectUserMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: rejectUserAccount,
    onSuccess: (data) => {
      toast.success(data.detail);
      void queryClient.invalidateQueries({ queryKey: ADMIN_USERS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ADMIN_DASHBOARD_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to reject user.");
      toast.error(parsed.message);
    },
  });
}

