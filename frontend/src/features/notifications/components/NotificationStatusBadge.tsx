import type {
  NotificationStatus,
  NotificationType,
} from "../types/notification.types";

const STATUS_STYLE_MAP: Record<NotificationStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  SENT: "border-emerald-200 bg-emerald-50 text-emerald-700",
  FAILED: "border-rose-200 bg-rose-50 text-rose-700",
};

const TYPE_LABEL_MAP: Record<NotificationType, string> = {
  BOOKING_CONFIRMED: "Booking Confirmed",
  PAYMENT_FAILED: "Payment Failed",
  BOOKING_CANCELLED: "Booking Cancelled",
  FLIGHT_DELAYED: "Flight Delayed",
  FLIGHT_CANCELLED: "Flight Cancelled",
};

const TYPE_STYLE_MAP: Record<NotificationType, string> = {
  BOOKING_CONFIRMED: "border-[#C9D6DE] bg-[#F2F6F8] text-[#1E2C35]",
  PAYMENT_FAILED: "border-rose-200 bg-rose-50/70 text-rose-800",
  BOOKING_CANCELLED: "border-slate-200 bg-slate-50 text-slate-700",
  FLIGHT_DELAYED: "border-amber-200 bg-amber-50/70 text-amber-800",
  FLIGHT_CANCELLED: "border-rose-200 bg-rose-50 text-rose-800",
};

export function NotificationStatusBadge({
  status,
}: {
  status: NotificationStatus;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE_MAP[status]}`}
    >
      {status}
    </span>
  );
}

export function NotificationTypeBadge({ type }: { type: NotificationType }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TYPE_STYLE_MAP[type]}`}
    >
      {TYPE_LABEL_MAP[type] || type}
    </span>
  );
}

export function formatNotificationTypeLabel(type: NotificationType): string {
  return TYPE_LABEL_MAP[type] || type;
}

