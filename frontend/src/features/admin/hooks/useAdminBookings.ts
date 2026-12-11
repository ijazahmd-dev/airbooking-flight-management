import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { BookingQueryParams } from "@/features/bookings/types/booking.types";
import { fetchAdminBookings } from "../services/adminBookingsApi";

export const ADMIN_BOOKINGS_KEYS = {
  all: ["admin", "bookings"] as const,
  list: (params: BookingQueryParams) =>
    ["admin", "bookings", "list", params] as const,
};

export function useAdminBookings(params: BookingQueryParams) {
  return useQuery({
    queryKey: ADMIN_BOOKINGS_KEYS.list(params),
    queryFn: () => fetchAdminBookings(params),
    placeholderData: keepPreviousData,
  });
}

