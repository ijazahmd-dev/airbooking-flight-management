import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";
import type {
  AdminReview,
  AdminReviewModerationResponse,
  AdminReviewQueryParams,
  CreateReviewPayload,
  FlightReviewSummary,
  MyFlightReview,
  PublicFlightReview,
  UpdateReviewPayload,
} from "../types/review.types";

export async function createReview(
  payload: CreateReviewPayload,
): Promise<MyFlightReview> {
  const response = await apiClient.post<MyFlightReview>("/reviews/", payload);
  return response.data;
}

export async function updateReview(
  id: string,
  payload: UpdateReviewPayload,
): Promise<MyFlightReview> {
  const response = await apiClient.patch<MyFlightReview>(`/reviews/${id}/`, payload);
  return response.data;
}

export async function fetchFlightReviews(
  flightId: string,
  page = 1,
  pageSize = 10,
): Promise<PaginatedResponse<PublicFlightReview>> {
  const response = await apiClient.get<PaginatedResponse<PublicFlightReview>>(
    `/flights/${flightId}/reviews/`,
    { params: { page, page_size: pageSize } },
  );
  return response.data;
}

export async function fetchFlightReviewSummary(
  flightId: string,
): Promise<FlightReviewSummary> {
  const response = await apiClient.get<FlightReviewSummary>(
    `/flights/${flightId}/reviews/summary/`,
  );
  return response.data;
}

export async function fetchAdminReviews(
  params: AdminReviewQueryParams = {},
): Promise<PaginatedResponse<AdminReview>> {
  const cleanParams: Record<string, string | number | boolean> = {};
  if (params.is_visible === "true") cleanParams.is_visible = true;
  if (params.is_visible === "false") cleanParams.is_visible = false;
  if (params.rating) cleanParams.rating = Number(params.rating);
  if (params.flight?.trim()) cleanParams.flight = params.flight.trim();
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.ordering) cleanParams.ordering = params.ordering;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const response = await apiClient.get<PaginatedResponse<AdminReview>>(
    "/admin/reviews/",
    { params: cleanParams },
  );
  return response.data;
}

export async function fetchAdminReviewDetail(id: string): Promise<AdminReview> {
  const response = await apiClient.get<AdminReview>(`/admin/reviews/${id}/`);
  return response.data;
}

export async function hideAdminReview(
  id: string,
): Promise<AdminReviewModerationResponse> {
  const response = await apiClient.post<AdminReviewModerationResponse>(
    `/admin/reviews/${id}/hide/`,
  );
  return response.data;
}

export async function restoreAdminReview(
  id: string,
): Promise<AdminReviewModerationResponse> {
  const response = await apiClient.post<AdminReviewModerationResponse>(
    `/admin/reviews/${id}/restore/`,
  );
  return response.data;
}

