import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";
import type {
  FlightSearchParams,
  FlightStatusTelemetry,
  FlightSuggestionItem,
  FlightSuggestionType,
  PublicFlight,
} from "../types/flight.types";

export async function searchFlights(
  params: FlightSearchParams,
): Promise<PaginatedResponse<PublicFlight>> {
  const cleanParams: Record<string, string | number> = {};
  if (params.origin?.trim()) cleanParams.origin = params.origin.trim();
  if (params.destination?.trim()) cleanParams.destination = params.destination.trim();
  if (params.departure_date) {
    cleanParams.departure_date = params.departure_date;
    cleanParams.tz_offset = new Date().getTimezoneOffset();
  }
  if (params.min_price?.trim()) cleanParams.min_price = params.min_price.trim();
  if (params.max_price?.trim()) cleanParams.max_price = params.max_price.trim();
  if (params.airline?.trim()) cleanParams.airline = params.airline.trim();
  if (params.status) cleanParams.status = params.status;
  if (params.ordering) cleanParams.ordering = params.ordering;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const response = await apiClient.get<PaginatedResponse<PublicFlight>>(
    "/flights/",
    { params: cleanParams },
  );
  return response.data;
}

export async function fetchFlightDetail(id: string): Promise<PublicFlight> {
  const response = await apiClient.get<PublicFlight>(`/flights/${id}/`);
  return response.data;
}

export async function fetchFlightStatus(
  id: string,
  refresh = false,
): Promise<FlightStatusTelemetry> {
  const response = await apiClient.get<FlightStatusTelemetry>(
    `/flights/${id}/status/`,
    { params: refresh ? { refresh: true } : undefined },
  );
  return response.data;
}

export async function fetchFlightSuggestions(
  type: FlightSuggestionType,
  q: string,
  limit = 8,
): Promise<FlightSuggestionItem[]> {
  const response = await apiClient.get<{ results: FlightSuggestionItem[] }>(
    "/flights/suggestions/",
    { params: { type, q: q.trim(), limit } },
  );
  return response.data.results;
}

