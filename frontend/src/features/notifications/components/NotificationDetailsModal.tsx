import { RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/utils/formatters";
import type { AdminNotification } from "../types/notification.types";
import {
  NotificationStatusBadge,
  NotificationTypeBadge,
} from "./NotificationStatusBadge";

interface NotificationDetailsModalProps {
  notification: AdminNotification | null;
  isRetrying: boolean;
  onClose: () => void;
  onRequestRetry: (notification: AdminNotification) => void;
}

export function NotificationDetailsModal({
  notification,
  isRetrying,
  onClose,
  onRequestRetry,
}: NotificationDetailsModalProps) {
  if (!notification) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-detail-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#D5E0E6] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <NotificationTypeBadge type={notification.notification_type} />
              <NotificationStatusBadge status={notification.status} />
            </div>
            <h2
              id="notification-detail-title"
              className="mt-1 font-serif-display text-xl font-semibold text-[#1E2C35]"
            >
              {notification.subject}
            </h2>
            <p className="break-all text-xs text-[#6E808C]">
              Recipient: {notification.recipient_email} ({notification.user_full_name})
            </p>
          </div>
          <button
            type="button"
            aria-label="Close notification details"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#6E808C] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-4 text-sm sm:p-6">
          <dl className="grid gap-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Notification ID
              </dt>
              <dd className="mt-0.5 break-all font-mono text-xs text-[#1E2C35]">
                {notification.id}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Idempotency Key
              </dt>
              <dd className="mt-0.5 break-all font-mono text-xs text-[#1E2C35]">
                {notification.idempotency_key}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Booking Reference
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-[#1E2C35]">
                {notification.booking_reference || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Flight Number
              </dt>
              <dd className="mt-0.5 text-xs font-medium text-[#1E2C35]">
                {notification.flight_number || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Attempts &amp; Created
              </dt>
              <dd className="mt-0.5 text-xs text-[#1E2C35]">
                {notification.attempt_count} attempt(s) &bull;{" "}
                {formatDateTime(notification.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Sent Timestamp
              </dt>
              <dd className="mt-0.5 text-xs text-[#1E2C35]">
                {notification.sent_at
                  ? formatDateTime(notification.sent_at)
                  : "Not delivered yet"}
              </dd>
            </div>
          </dl>

          {notification.last_error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-800">
                Sanitized Last Error
              </p>
              <p className="mt-1 break-words font-mono text-xs text-rose-900">
                {notification.last_error}
              </p>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5C7A8C]">
              Context Snapshot
            </p>
            <pre className="mt-2 max-h-56 overflow-auto rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 font-mono text-xs text-[#334856]">
              {JSON.stringify(notification.context_snapshot, null, 2)}
            </pre>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
          <Button
            type="button"
            variant="secondary"
            className="rounded-full px-5"
            onClick={onClose}
          >
            Close
          </Button>
          {notification.status === "FAILED" && (
            <Button
              type="button"
              variant="primary"
              className="rounded-full px-5"
              isLoading={isRetrying}
              disabled={isRetrying}
              onClick={() => onRequestRetry(notification)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Delivery
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

