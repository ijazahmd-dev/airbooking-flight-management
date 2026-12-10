export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type UserRole = "USER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  approval_status: ApprovalStatus;
  date_joined: string;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  password_confirm: string;
}

export interface RegisterResponse {
  detail: string;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  user: User;
}

export interface RefreshResponse {
  access: string;
}

export interface UpdateProfilePayload {
  first_name: string;
  last_name: string;
}

export interface AuthErrorBody {
  detail?: string;
  code?: string;
  [key: string]: unknown;
}

