import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchAdminDashboardStats } from "../services/adminDashboardApi";

export const ADMIN_DASHBOARD_KEYS = {
  all: ["admin", "dashboard"] as const,
  stats: (days: number) => ["admin", "dashboard", "stats", days] as const,
};

export function useAdminDashboardStats(days = 14) {
  return useQuery({
    queryKey: ADMIN_DASHBOARD_KEYS.stats(days),
    queryFn: () => fetchAdminDashboardStats(days),
    placeholderData: keepPreviousData,
  });
}

