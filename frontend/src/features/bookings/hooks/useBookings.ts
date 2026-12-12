import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { FLIGHT_KEYS } from "@/features/flights/hooks/useFlights";
import { parseApiError } from "@/utils/apiError";
import {
  cancelBooking,
  createBooking,
  fetchBookingDetail,
  fetchBookings,
  payBooking,
} from "../services/bookingsApi";
import type {
  BookingQueryParams,
  PayBookingPayload,
} from "../types/booking.types";

export const BOOKING_KEYS = {
  all: ["bookings"] as const,
  list: (params: BookingQueryParams) => ["bookings", "list", params] as const,
  detail: (id: string) => ["bookings", "detail", id] as const,
};

export function useBookings(params: BookingQueryParams = {}) {
  return useQuery({
    queryKey: BOOKING_KEYS.list(params),
    queryFn: () => fetchBookings(params),
    placeholderData: keepPreviousData,
  });
}

export function useBookingDetail(id: string | undefined) {
  return useQuery({
    queryKey: BOOKING_KEYS.detail(id || ""),
    queryFn: () => fetchBookingDetail(id!),
    enabled: Boolean(id),
  });
}

export function useCreateBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createBooking,
    onSuccess: (booking) => {
      toast.success(
        `Seats reserved (${booking.booking_reference}). Proceed to payment.`,
      );
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Unable to reserve seats.");
      toast.error(parsed.message);
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
  });
}

export function usePayBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PayBookingPayload }) =>
      payBooking(id, payload),
    onSuccess: (res) => {
      if (res.booking.booking_status === "CONFIRMED") {
        toast.success(res.detail);
      } else {
        toast.error(res.detail);
      }
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Unable to process payment.");
      toast.error(parsed.message);
    },
  });
}

export function useCancelBookingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelBooking,
    onSuccess: (res) => {
      toast.success(res.detail);
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: ["admin", "bookings"] });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.all });
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Unable to cancel booking.");
      toast.error(parsed.message);
    },
  });
}
