import { apiClient } from "@/lib/axios";
import type { AdminDashboardStats } from "../types/dashboard.types";

export async function fetchAdminDashboardStats(
  days = 14,
): Promise<AdminDashboardStats> {
  const response = await apiClient.get<AdminDashboardStats>(
    "/admin/dashboard/stats/",
    { params: { days } },
  );
  return response.data;
}

