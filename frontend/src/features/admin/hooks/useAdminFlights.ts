import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { FLIGHT_KEYS } from "@/features/flights/hooks/useFlights";
import type {
  AdminFlightPayload,
  AdminFlightsQueryParams,
} from "@/features/flights/types/flight.types";
import { parseApiError } from "@/utils/apiError";
import {
  createAdminFlight,
  deleteAdminFlight,
  fetchAdminFlights,
  importFlightsFromAirLabs,
  updateAdminFlight,
} from "../services/adminFlightsApi";

export const ADMIN_FLIGHTS_KEYS = {
  all: ["admin", "flights"] as const,
  list: (params: AdminFlightsQueryParams) =>
    ["admin", "flights", "list", params] as const,
};

export function useAdminFlights(params: AdminFlightsQueryParams) {
  return useQuery({
    queryKey: ADMIN_FLIGHTS_KEYS.list(params),
    queryFn: () => fetchAdminFlights(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateFlightMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAdminFlight,
    onSuccess: () => {
      toast.success("Flight created successfully.");
      void queryClient.invalidateQueries({ queryKey: ADMIN_FLIGHTS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to create flight.");
      toast.error(parsed.message);
    },
  });
}

export function useUpdateFlightMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<AdminFlightPayload>;
    }) => updateAdminFlight(id, payload),
    onSuccess: () => {
      toast.success("Flight updated successfully.");
      void queryClient.invalidateQueries({ queryKey: ADMIN_FLIGHTS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to update flight.");
      toast.error(parsed.message);
    },
  });
}

export function useDeleteFlightMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAdminFlight,
    onSuccess: () => {
      toast.success("Flight deleted successfully.");
      void queryClient.invalidateQueries({ queryKey: ADMIN_FLIGHTS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to delete flight.");
      toast.error(parsed.message);
    },
  });
}

export function useImportAirLabsFlightsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: importFlightsFromAirLabs,
    onSuccess: (res) => {
      toast.success(res.detail);
      void queryClient.invalidateQueries({ queryKey: ADMIN_FLIGHTS_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to import flights from AirLabs.");
      toast.error(parsed.message);
    },
  });
}

