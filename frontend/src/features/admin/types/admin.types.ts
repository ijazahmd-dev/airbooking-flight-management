import type { ApprovalStatus, UserRole } from "@/features/auth/types/auth.types";

export interface AdminUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  approval_status: ApprovalStatus;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface AdminUserActionResponse {
  detail: string;
  user: AdminUser;
}

export interface AdminUsersQueryParams {
  page?: number;
  approval_status?: ApprovalStatus | "";
  role?: UserRole | "";
  search?: string;
}

