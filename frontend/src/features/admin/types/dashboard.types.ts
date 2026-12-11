import type { Booking } from "@/features/bookings/types/booking.types";
import type { AdminUser } from "./admin.types";

export interface UserStats {
  total_users: number;
  pending_users: number;
  approved_users: number;
  rejected_users: number;
}

export interface FlightStats {
  total_flights: number;
  upcoming_flights: number;
  cancelled_flights: number;
}

export interface BookingStats {
  total_bookings: number;
  confirmed_bookings: number;
  pending_payment_bookings: number;
  cancelled_bookings: number;
  failed_bookings: number;
  simulated_booking_revenue: string;
}

export interface StatusDistributionItem {
  status: string;
  label: string;
  count: number;
}

export interface BookingTrendPoint {
  date: string;
  bookings: number;
  confirmed: number;
  simulated_revenue: string;
}

export interface TopRouteItem {
  origin_iata: string;
  destination_iata: string;
  route: string;
  bookings_count: number;
  seats_booked: number;
  simulated_revenue: string;
}

export interface ProviderHealth {
  provider: string;
  enabled: boolean;
  last_request_succeeded: boolean | null;
  last_successful_sync: string | null;
  last_error: string | null;
  synced_flights_count: number;
}

export interface AdminDashboardStats {
  trend_days: number;
  users: UserStats;
  flights: FlightStats;
  bookings: BookingStats;
  booking_status_distribution: StatusDistributionItem[];
  payment_status_distribution: StatusDistributionItem[];
  flight_status_distribution: StatusDistributionItem[];
  booking_trends: BookingTrendPoint[];
  top_routes: TopRouteItem[];
  recent_bookings: Booking[];
  recent_registrations: AdminUser[];
  pending_approvals: AdminUser[];
  provider_health: ProviderHealth;
}

