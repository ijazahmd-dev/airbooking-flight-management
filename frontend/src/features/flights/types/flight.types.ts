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

export type FlightStatusDataSource = "LIVE" | "CACHED" | "DEMO";

export interface FlightStatusTelemetry {
  flight_id: string;
  flight_number: string;
  flight_iata: string;
  airline: string;
  airline_iata: string;
  origin: string;
  origin_iata: string;
  destination: string;
  destination_iata: string;
  scheduled_departure: string;
  estimated_departure: string | null;
  actual_departure: string | null;
  scheduled_arrival: string;
  estimated_arrival: string | null;
  actual_arrival: string | null;
  departure_delay_minutes: number | null;
  arrival_delay_minutes: number | null;
  departure_terminal: string | null;
  departure_gate: string | null;
  arrival_terminal: string | null;
  arrival_gate: string | null;
  aircraft_icao: string | null;
  normalized_status: FlightStatus;
  status_mapped: boolean;
  provider_raw_status: string | null;
  data_source: FlightStatusDataSource;
  is_stale: boolean;
  last_updated: string;
}

export type FlightSuggestionType = "airport" | "airline";

export interface FlightSuggestionItem {
  iata_code: string;
  name: string;
  city?: string;
  country_code?: string;
}

