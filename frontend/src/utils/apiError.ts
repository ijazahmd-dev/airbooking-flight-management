import axios from "axios";

export interface ParsedApiError {
  message: string;
  code?: string;
  fieldErrors: Record<string, string>;
}

export function parseApiError(error: unknown, fallback = "Something went wrong."): ParsedApiError {
  if (!axios.isAxiosError(error) || !error.response?.data) {
    return { message: fallback, fieldErrors: {} };
  }

  const data = error.response.data as Record<string, unknown>;
  const code = typeof data.code === "string" ? data.code : undefined;
  const fieldErrors: Record<string, string> = {};

  for (const [key, value] of Object.entries(data)) {
    if (key === "detail" || key === "code") continue;
    if (Array.isArray(value) && value.length > 0 && typeof value[0] === "string") {
      fieldErrors[key] = value[0];
    } else if (typeof value === "string") {
      fieldErrors[key] = value;
    }
  }

  const message =
    typeof data.detail === "string"
      ? data.detail
      : Object.values(fieldErrors)[0] || fallback;

  return { message, code, fieldErrors };
}

