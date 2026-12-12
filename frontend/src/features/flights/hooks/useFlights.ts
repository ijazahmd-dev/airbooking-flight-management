import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { parseApiError } from "@/utils/apiError";
import {
  fetchFlightDetail,
  fetchFlightStatus,
  fetchFlightSuggestions,
  searchFlights,
} from "../services/flightsApi";
import type {
  FlightSearchParams,
  FlightSuggestionType,
  PublicFlight,
} from "../types/flight.types";

export const FLIGHT_KEYS = {
  all: ["flights"] as const,
  search: (params: FlightSearchParams) => ["flights", "search", params] as const,
  detail: (id: string) => ["flights", "detail", id] as const,
  status: (id: string) => ["flights", "status", id] as const,
  suggestions: (type: FlightSuggestionType, q: string) =>
    ["flights", "suggestions", type, q] as const,
};

const DEFAULT_STATUS_POLL_MS = 60_000;

export function useSearchFlights(params: FlightSearchParams) {
  return useQuery({
    queryKey: FLIGHT_KEYS.search(params),
    queryFn: () => searchFlights(params),
    placeholderData: keepPreviousData,
  });
}

export function useFlightSuggestions(
  type: FlightSuggestionType,
  query: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: FLIGHT_KEYS.suggestions(type, query.trim().toLowerCase()),
    queryFn: () => fetchFlightSuggestions(type, query, 8),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useFlightDetail(id: string | undefined, alwaysFresh = false) {
  return useQuery({
    queryKey: FLIGHT_KEYS.detail(id || ""),
    queryFn: () => fetchFlightDetail(id!),
    enabled: Boolean(id),
    ...(alwaysFresh
      ? {
          staleTime: 0,
          refetchOnMount: "always" as const,
        }
      : {}),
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
    staleTime: (q) => (q.state.data?.is_stale ? 0 : 30_000),
    refetchInterval: refetchIntervalMs,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (!id || !query.data) return;
    const cachedDetail = queryClient.getQueryData<PublicFlight>(FLIGHT_KEYS.detail(id));
    if (cachedDetail && cachedDetail.flight_status !== query.data.normalized_status) {
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.detail(id) });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    }
  }, [id, query.data, queryClient]);

  const refreshNow = async () => {
    if (!id || isManualRefreshing) return;
    setIsManualRefreshing(true);
    try {
      const fresh = await fetchFlightStatus(id, true);
      queryClient.setQueryData(FLIGHT_KEYS.status(id), fresh);
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.detail(id) });
      if (fresh.is_stale) {
        toast.warning("Live provider refresh failed; showing cached telemetry.");
      } else {
        toast.success(
          fresh.data_source === "LIVE"
            ? "Live flight status updated."
            : `Status refreshed (${fresh.data_source}).`,
        );
      }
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
