import { apiClient, performTokenRefresh } from "@/lib/axios";
import type {
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  RegisterResponse,
  UpdateProfilePayload,
  User,
} from "../types/auth.types";
import { clearAccessToken, setAccessToken } from "./authTokenStore";

export async function fetchCsrfCookie(): Promise<void> {
  await apiClient.get("/auth/csrf/");
}

export async function registerUser(
  payload: RegisterPayload,
): Promise<RegisterResponse> {
  const response = await apiClient.post<RegisterResponse>(
    "/auth/register/",
    payload,
  );
  return response.data;
}

export async function loginUser(payload: LoginPayload): Promise<LoginResponse> {
  await fetchCsrfCookie();
  const response = await apiClient.post<LoginResponse>("/auth/login/", payload);
  setAccessToken(response.data.access);
  return response.data;
}

export async function refreshSessionToken(): Promise<string> {
  return performTokenRefresh();
}

export async function logoutUser(): Promise<void> {
  try {
    await fetchCsrfCookie();
    await apiClient.post("/auth/logout/", {});
  } finally {
    clearAccessToken();
  }
}

export async function fetchCurrentUser(): Promise<User> {
  const response = await apiClient.get<User>("/auth/me/");
  return response.data;
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<User> {
  const response = await apiClient.patch<User>("/auth/me/", payload);
  return response.data;
}

