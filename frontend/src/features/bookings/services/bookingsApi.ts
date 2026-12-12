import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";
import type {
  Booking,
  BookingActionResponse,
  BookingQueryParams,
  CreateBookingPayload,
  PayBookingPayload,
} from "../types/booking.types";

export function buildBookingQueryParams(
  params: BookingQueryParams = {},
): Record<string, string | number | boolean> {
  const cleanParams: Record<string, string | number | boolean> = {};
  if (params.booking_status) cleanParams.booking_status = params.booking_status;
  if (params.payment_status) cleanParams.payment_status = params.payment_status;
  if (params.trip_type) cleanParams.trip_type = params.trip_type;
  if (params.departure_from) cleanParams.departure_from = params.departure_from;
  if (params.departure_to) cleanParams.departure_to = params.departure_to;
  if (params.search?.trim()) cleanParams.search = params.search.trim();
  if (params.ordering) cleanParams.ordering = params.ordering;
  if (params.mine) cleanParams.mine = true;
  if (params.review_eligible !== undefined) {
    cleanParams.review_eligible = params.review_eligible;
  }
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;
  return cleanParams;
}

export async function createBooking(
  payload: CreateBookingPayload,
): Promise<Booking> {
  const response = await apiClient.post<Booking>("/bookings/", payload);
  return response.data;
}

export async function fetchBookings(
  params: BookingQueryParams = {},
): Promise<PaginatedResponse<Booking>> {
  const response = await apiClient.get<PaginatedResponse<Booking>>("/bookings/", {
    params: buildBookingQueryParams(params),
  });
  return response.data;
}

export async function fetchBookingDetail(id: string): Promise<Booking> {
  const response = await apiClient.get<Booking>(`/bookings/${id}/`);
  return response.data;
}

export async function payBooking(
  id: string,
  payload: PayBookingPayload,
): Promise<BookingActionResponse> {
  const response = await apiClient.post<BookingActionResponse>(
    `/bookings/${id}/pay/`,
    payload,
  );
  return response.data;
}

export async function cancelBooking(id: string): Promise<BookingActionResponse> {
  const response = await apiClient.post<BookingActionResponse>(
    `/bookings/${id}/cancel/`,
    {},
  );
  return response.data;
}
