import { apiClient } from "@/lib/axios";
import type {
  AdminFlight,
  AdminFlightPayload,
  AdminFlightsQueryParams,
} from "@/features/flights/types/flight.types";
import type { PaginatedResponse } from "@/types/api";

export async function fetchAdminFlights(
  params: AdminFlightsQueryParams,
): Promise<PaginatedResponse<AdminFlight>> {
  const cleanParams: Record<string, string | number> = {};
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.status) cleanParams.status = params.status;
  if (params.origin?.trim()) cleanParams.origin = params.origin.trim();
  if (params.destination?.trim()) cleanParams.destination = params.destination.trim();
  if (params.departure_date) cleanParams.departure_date = params.departure_date;
  if (params.ordering) cleanParams.ordering = params.ordering;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const response = await apiClient.get<PaginatedResponse<AdminFlight>>(
    "/admin/flights/",
    { params: cleanParams },
  );
  return response.data;
}

export async function createAdminFlight(
  payload: AdminFlightPayload,
): Promise<AdminFlight> {
  const response = await apiClient.post<AdminFlight>("/admin/flights/", payload);
  return response.data;
}

export async function updateAdminFlight(
  id: string,
  payload: Partial<AdminFlightPayload>,
): Promise<AdminFlight> {
  const response = await apiClient.patch<AdminFlight>(
    `/admin/flights/${id}/`,
    payload,
  );
  return response.data;
}

export async function deleteAdminFlight(id: string): Promise<void> {
  await apiClient.delete(`/admin/flights/${id}/`);
}

