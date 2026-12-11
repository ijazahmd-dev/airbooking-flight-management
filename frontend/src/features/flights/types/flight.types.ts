export type FlightStatus =
  | "SCHEDULED"
  | "ON_TIME"
  | "DELAYED"
  | "BOARDING"
  | "DEPARTED"
  | "LANDED"
  | "CANCELLED";

export interface PublicFlight {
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
  arrival_time: string;
  duration_minutes: number;
  ticket_price: string;
  total_seats: number;
  available_seats: number;
  flight_status: FlightStatus;
}

export interface AdminFlight extends PublicFlight {
  created_at: string;
  updated_at: string;
}

export type FlightOrdering =
  | "departure_time"
  | "-departure_time"
  | "ticket_price"
  | "-ticket_price"
  | "-available_seats"
  | "arrival_time";

export interface FlightSearchParams {
  origin?: string;
  destination?: string;
  departure_date?: string;
  min_price?: string;
  max_price?: string;
  airline?: string;
  status?: Exclude<FlightStatus, "CANCELLED"> | "";
  ordering?: FlightOrdering;
  page?: number;
  page_size?: number;
}

export interface AdminFlightsQueryParams {
  search?: string;
  status?: FlightStatus | "";
  origin?: string;
  destination?: string;
  departure_date?: string;
  ordering?: FlightOrdering;
  page?: number;
  page_size?: number;
}

export interface AdminFlightPayload {
  flight_number: string;
  airline: string;
  airline_iata?: string;
  flight_iata?: string;
  origin: string;
  origin_iata: string;
  destination: string;
  destination_iata: string;
  departure_time: string;
  arrival_time: string;
  ticket_price: string;
  total_seats: number;
  available_seats?: number;
  flight_status?: FlightStatus;
}

