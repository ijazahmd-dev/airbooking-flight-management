import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { parseApiError } from "@/utils/apiError";
import {
  fetchFlightDetail,
  fetchFlightStatus,
  searchFlights,
} from "../services/flightsApi";
import type { FlightSearchParams } from "../types/flight.types";

export const FLIGHT_KEYS = {
  all: ["flights"] as const,
  search: (params: FlightSearchParams) => ["flights", "search", params] as const,
  detail: (id: string) => ["flights", "detail", id] as const,
  status: (id: string) => ["flights", "status", id] as const,
};

const DEFAULT_STATUS_POLL_MS = 60_000;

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

export function useFlightStatus(
  id: string | undefined,
  refetchIntervalMs: number | false = DEFAULT_STATUS_POLL_MS,
) {
  const queryClient = useQueryClient();
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const query = useQuery({
    queryKey: FLIGHT_KEYS.status(id || ""),
    queryFn: () => fetchFlightStatus(id!, false),
    enabled: Boolean(id),
    staleTime: 30_000,
    refetchInterval: refetchIntervalMs,
    refetchIntervalInBackground: false,
  });

  const refreshNow = async () => {
    if (!id || isManualRefreshing) return;
    setIsManualRefreshing(true);
    try {
      const fresh = await fetchFlightStatus(id, true);
      queryClient.setQueryData(FLIGHT_KEYS.status(id), fresh);
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.detail(id) });
      toast.success(
        fresh.data_source === "LIVE"
          ? "Live flight status updated."
          : `Status refreshed (${fresh.data_source}).`,
      );
    } catch (err) {
      const parsed = parseApiError(err, "Unable to refresh flight status.");
      toast.error(parsed.message);
    } finally {
      setIsManualRefreshing(false);
    }
  };

  return {
    ...query,
    isManualRefreshing,
    refreshNow,
  };
}
