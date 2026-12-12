export type NotificationType =
  | "BOOKING_CONFIRMED"
  | "PAYMENT_FAILED"
  | "BOOKING_CANCELLED"
  | "FLIGHT_DELAYED"
  | "FLIGHT_CANCELLED";

export type NotificationStatus = "PENDING" | "SENT" | "FAILED";

export interface AdminNotification {
  id: string;
  user: string;
  user_full_name: string;
  booking: string | null;
  booking_reference: string | null;
  flight: string | null;
  flight_number: string | null;
  notification_type: NotificationType;
  idempotency_key: string;
  recipient_email: string;
  subject: string;
  context_snapshot: Record<string, unknown>;
  status: NotificationStatus;
  attempt_count: number;
  last_error: string;
  created_at: string;
  sent_at: string | null;
  updated_at: string;
}

export interface AdminNotificationQueryParams {
  status?: NotificationStatus | "";
  notification_type?: NotificationType | "";
  created_from?: string;
  created_to?: string;
  search?: string;
  ordering?: "-created_at" | "created_at" | "-sent_at" | "-attempt_count";
  page?: number;
  page_size?: number;
}

export interface AdminNotificationRetryResponse {
  detail: string;
  notification: AdminNotification;
}

