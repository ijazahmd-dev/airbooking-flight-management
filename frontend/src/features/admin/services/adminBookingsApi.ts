import { buildBookingQueryParams } from "@/features/bookings/services/bookingsApi";
import type {
  Booking,
  BookingQueryParams,
} from "@/features/bookings/types/booking.types";
import { apiClient } from "@/lib/axios";
import type { PaginatedResponse } from "@/types/api";

export async function fetchAdminBookings(
  params: BookingQueryParams = {},
): Promise<PaginatedResponse<Booking>> {
  const response = await apiClient.get<PaginatedResponse<Booking>>(
    "/admin/bookings/",
    { params: buildBookingQueryParams(params) },
  );
  return response.data;
}

