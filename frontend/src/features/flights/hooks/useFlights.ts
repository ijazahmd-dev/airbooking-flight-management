import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchFlightDetail, searchFlights } from "../services/flightsApi";
import type { FlightSearchParams } from "../types/flight.types";

export const FLIGHT_KEYS = {
  all: ["flights"] as const,
  search: (params: FlightSearchParams) => ["flights", "search", params] as const,
  detail: (id: string) => ["flights", "detail", id] as const,
};

export function useSearchFlights(params: FlightSearchParams) {
  return useQuery({
    queryKey: FLIGHT_KEYS.search(params),
    queryFn: () => searchFlights(params),
    placeholderData: keepPreviousData,
  });
}

export function useFlightDetail(id: string | undefined) {
  return useQuery({
    queryKey: FLIGHT_KEYS.detail(id || ""),
    queryFn: () => fetchFlightDetail(id!),
    enabled: Boolean(id),
  });
}

