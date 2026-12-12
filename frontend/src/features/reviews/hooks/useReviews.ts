import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";

import { BOOKING_KEYS } from "@/features/bookings/hooks/useBookings";
import { fetchBookings } from "@/features/bookings/services/bookingsApi";
import { FLIGHT_KEYS } from "@/features/flights/hooks/useFlights";
import { parseApiError } from "@/utils/apiError";
import {
  createReview,
  fetchAdminReviews,
  fetchFlightReviewSummary,
  fetchFlightReviews,
  hideAdminReview,
  restoreAdminReview,
  updateReview,
} from "../services/reviewsApi";
import type {
  AdminReviewQueryParams,
  CreateReviewPayload,
  UpdateReviewPayload,
} from "../types/review.types";

export const REVIEW_KEYS = {
  all: ["reviews"] as const,
  flightList: (flightId: string, page: number) =>
    ["reviews", "flight", flightId, "list", page] as const,
  flightSummary: (flightId: string) =>
    ["reviews", "flight", flightId, "summary"] as const,
  flightAll: (flightId: string) => ["reviews", "flight", flightId] as const,
  eligibleBookings: () => ["bookings", "review-eligible"] as const,
  adminList: (params: AdminReviewQueryParams) =>
    ["admin", "reviews", params] as const,
  adminAll: () => ["admin", "reviews"] as const,
};

export function useFlightReviewSummary(flightId: string, enabled = true) {
  return useQuery({
    queryKey: REVIEW_KEYS.flightSummary(flightId),
    queryFn: () => fetchFlightReviewSummary(flightId),
    enabled: Boolean(flightId) && enabled,
    staleTime: 60_000,
  });
}

export function useFlightReviews(flightId: string, page = 1, enabled = true) {
  return useQuery({
    queryKey: REVIEW_KEYS.flightList(flightId, page),
    queryFn: () => fetchFlightReviews(flightId, page, 10),
    enabled: Boolean(flightId) && enabled,
    placeholderData: keepPreviousData,
  });
}

export function useReviewEligibleBookings(enabled: boolean) {
  return useQuery({
    queryKey: REVIEW_KEYS.eligibleBookings(),
    queryFn: () =>
      fetchBookings({
        mine: true,
        review_eligible: true,
        ordering: "-created_at",
        page_size: 10,
      }),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateReviewPayload) => createReview(payload),
    onSuccess: (review) => {
      toast.success("Thank you for reviewing your journey.");
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.eligibleBookings() });
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.flightAll(review.flight) });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.detail(review.flight) });
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.adminAll() });
    },
    onError: (err) => {
      toast.error(parseApiError(err, "Unable to submit your review.").message);
    },
  });
}

export function useUpdateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateReviewPayload }) =>
      updateReview(id, payload),
    onSuccess: (review) => {
      toast.success("Your review has been updated.");
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.flightAll(review.flight) });
      void queryClient.invalidateQueries({ queryKey: FLIGHT_KEYS.detail(review.flight) });
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.adminAll() });
    },
    onError: (err) => {
      toast.error(parseApiError(err, "Unable to update your review.").message);
    },
  });
}

export function useAdminReviews(params: AdminReviewQueryParams) {
  return useQuery({
    queryKey: REVIEW_KEYS.adminList(params),
    queryFn: () => fetchAdminReviews(params),
    placeholderData: keepPreviousData,
  });
}

export function useHideAdminReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => hideAdminReview(id),
    onSuccess: (res) => {
      toast.success(res.detail || "Review hidden from public view.");
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.adminAll() });
      void queryClient.invalidateQueries({
        queryKey: REVIEW_KEYS.flightAll(res.review.flight.id),
      });
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
    },
    onError: (err) => {
      toast.error(parseApiError(err, "Unable to hide review.").message);
    },
  });
}

export function useRestoreAdminReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => restoreAdminReview(id),
    onSuccess: (res) => {
      toast.success(res.detail || "Review restored to public view.");
      void queryClient.invalidateQueries({ queryKey: REVIEW_KEYS.adminAll() });
      void queryClient.invalidateQueries({
        queryKey: REVIEW_KEYS.flightAll(res.review.flight.id),
      });
      void queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all });
    },
    onError: (err) => {
      toast.error(parseApiError(err, "Unable to restore review.").message);
    },
  });
}
