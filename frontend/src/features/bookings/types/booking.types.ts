import type { FlightStatus } from "@/features/flights/types/flight.types";

export type BookingStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "FAILED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED";

export type PaymentMethod = "CARD" | "UPI" | "NET_BANKING" | "WALLET";

export interface BookingFlightSummary {
  id: string;
  flight_number: string;
  airline: string;
  airline_iata: string;
  flight_iata: string;
  origin: string;
  origin_iata: string;
  destination: string;
  destination_iata: string;
  departure_time: string;
  estimated_departure_time?: string | null;
  arrival_time: string;
  duration_minutes: number;
  flight_status: FlightStatus;
  departure_delay_minutes?: number | null;
  arrival_delay_minutes?: number | null;
  departure_terminal?: string;
  departure_gate?: string;
}

export interface PaymentSummary {
  id: string;
  amount: string;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  transaction_reference: string;
  failure_reason: string;
  created_at: string;
  updated_at: string;
}

export type ReviewEligibilityStatus = "ELIGIBLE" | "SUBMITTED" | "NOT_ELIGIBLE";

export interface BookingReviewSummary {
  id: string;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: string;
  booking_reference: string;
  user: string;
  user_email: string;
  user_full_name: string;
  flight: BookingFlightSummary;
  seats: number;
  unit_price: string;
  total_amount: string;
  booking_status: BookingStatus;
  can_cancel: boolean;
  payment: PaymentSummary | null;
  review_eligibility?: ReviewEligibilityStatus;
  review?: BookingReviewSummary | null;
  created_at: string;
  updated_at: string;
}

export type BookingOrdering =
  | "-created_at"
  | "created_at"
  | "flight__departure_time"
  | "-flight__departure_time"
  | "-total_amount"
  | "total_amount";

export interface BookingQueryParams {
  booking_status?: BookingStatus | "";
  payment_status?: PaymentStatus | "";
  trip_type?: "upcoming" | "past" | "";
  departure_from?: string;
  departure_to?: string;
  search?: string;
  ordering?: BookingOrdering;
  mine?: boolean;
  review_eligible?: boolean;
  page?: number;
  page_size?: number;
}

export interface CreateBookingPayload {
  flight: string;
  seats: number;
}

export interface PayBookingPayload {
  payment_method: PaymentMethod;
}

export interface BookingActionResponse {
  detail: string;
  booking: Booking;
}
