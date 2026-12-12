export interface PublicFlightReview {
  id: string;
  flight: string;
  rating: number;
  comment: string;
  reviewer_display_name: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface MyFlightReview {
  id: string;
  booking: string;
  flight: string;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface FlightReviewSummary {
  flight_id: string;
  average_rating: number | null;
  total_reviews: number;
  rating_distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface CreateReviewPayload {
  booking: string;
  rating: number;
  comment?: string;
}

export interface UpdateReviewPayload {
  rating?: number;
  comment?: string;
}

export interface AdminReviewFlight {
  id: string;
  flight_number: string;
  airline: string;
  origin_iata: string;
  destination_iata: string;
  departure_time: string;
  arrival_time: string;
  flight_status: string;
}

export interface AdminReview {
  id: string;
  booking: string;
  booking_reference: string;
  user: string;
  user_full_name: string;
  user_email: string;
  flight: AdminReviewFlight;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminReviewQueryParams {
  is_visible?: "" | "true" | "false";
  rating?: "" | "1" | "2" | "3" | "4" | "5";
  flight?: string;
  search?: string;
  ordering?: "-created_at" | "created_at" | "-rating" | "rating";
  page?: number;
  page_size?: number;
}

export interface AdminReviewModerationResponse {
  detail: string;
  review: AdminReview;
}

