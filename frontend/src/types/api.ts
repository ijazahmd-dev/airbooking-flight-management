export interface HealthResponse {
  status: "ok" | "degraded";
  database: "connected" | "error";
  redis: "connected" | "error";
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiErrorResponse {
  detail?: string;
  code?: string;
  [key: string]: unknown;
}

