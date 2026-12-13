import { Eye, Mail, RotateCcw, Search } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { AdminConsoleHeader } from "@/features/admin/components/AdminConsoleHeader";
import { formatDateTime } from "@/utils/formatters";
import { NotificationDetailsModal } from "../components/NotificationDetailsModal";
import {
  NotificationStatusBadge,
  NotificationTypeBadge,
} from "../components/NotificationStatusBadge";
import {
  useAdminNotifications,
  useRetryNotificationMutation,
} from "../hooks/useNotifications";
import type {
  AdminNotification,
  NotificationStatus,
  NotificationType,
} from "../types/notification.types";

const PAGE_SIZE = 15;

export function AdminNotificationsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<NotificationStatus | "">("");
  const [typeFilter, setTypeFilter] = useState<NotificationType | "">("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [selectedNotification, setSelectedNotification] =
    useState<AdminNotification | null>(null);
  const [confirmRetryTarget, setConfirmRetryTarget] =
    useState<AdminNotification | null>(null);

  const { data, isLoading, isFetching, isError } = useAdminNotifications({
    page,
    page_size: PAGE_SIZE,
    search,
    status: statusFilter,
    notification_type: typeFilter,
    created_from: createdFrom,
    created_to: createdTo,
    ordering: "-created_at",
  });

  const retryMutation = useRetryNotificationMutation();
  const totalPages = data ? Math.max(1, Math.ceil(data.count / PAGE_SIZE)) : 1;

  const handleReset = () => {
    setPage(1);
    setSearch("");
    setStatusFilter("");
    setTypeFilter("");
    setCreatedFrom("");
    setCreatedTo("");
  };

  const handleConfirmRetry = async () => {
    if (!confirmRetryTarget) return;
    try {
      const response = await retryMutation.mutateAsync(confirmRetryTarget.id);
      if (selectedNotification?.id === confirmRetryTarget.id) {
        setSelectedNotification(response.notification);
      }
      setConfirmRetryTarget(null);
    } catch {
      // Error toast is handled cleanly by useRetryNotificationMutation.
    }
  };

  return (
    <div className="space-y-6">
      <AdminConsoleHeader
        title="Email Notifications"
        description="Monitor asynchronous booking and flight alert emails, inspect delivery diagnostics, and retry failed dispatches."
      />

      <section className="rounded-2xl border border-[#E6EDF1] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E808C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search recipient, booking ref, flight..."
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-10 pr-3.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#334856] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by notification status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as NotificationStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SENT">Sent</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by notification type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as NotificationType | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            >
              <option value="">All Notification Types</option>
              <option value="BOOKING_CONFIRMED">Booking Confirmed</option>
              <option value="PAYMENT_FAILED">Payment Failed</option>
              <option value="BOOKING_CANCELLED">Booking Cancelled</option>
              <option value="FLIGHT_DELAYED">Flight Delayed</option>
              <option value="FLIGHT_CANCELLED">Flight Cancelled</option>
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-[1fr_1fr_auto] lg:col-span-4">
            <input
              type="date"
              aria-label="Created from date"
              value={createdFrom}
              onChange={(e) => {
                setCreatedFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-2.5 py-2 text-xs text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            />
            <input
              type="date"
              aria-label="Created to date"
              value={createdTo}
              onChange={(e) => {
                setCreatedTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-2.5 py-2 text-xs text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-xl px-3 py-2"
              aria-label="Reset notification filters"
              onClick={handleReset}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E6EDF1] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6" aria-label="Loading notifications">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Unable to load notification logs.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Mail className="mx-auto h-8 w-8 text-[#9AAAB5]" />
            <p className="mt-2 text-sm font-medium text-[#1E2C35]">
              No email notifications found
            </p>
            <p className="mt-1 text-xs text-[#6E808C]">
              Notifications appear automatically when booking or flight status
              events occur.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="block min-w-full divide-y divide-[#E6EDF1] text-left text-sm md:table">
                <thead className="hidden bg-[#F8FAFB] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D] md:table-header-group">
                  <tr>
                    <th className="px-5 py-3.5">Type &amp; Subject</th>
                    <th className="px-5 py-3.5">Recipient</th>
                    <th className="px-5 py-3.5">Booking / Flight</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Attempts &amp; Created</th>
                    <th className="px-5 py-3.5">Last Error</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-[#E6EDF1] md:table-row-group">
                  {data.results.map((item) => (
                    <tr
                      key={item.id}
                      className="flex flex-col gap-2.5 p-4 hover:bg-[#FAFBFB] md:table-row md:p-0"
                    >
                      <td className="order-1 block md:table-cell md:px-5 md:py-4">
                        <NotificationTypeBadge type={item.notification_type} />
                        <p className="mt-1.5 max-w-full text-xs font-medium text-[#1E2C35] md:mt-1 md:max-w-xs md:truncate">
                          {item.subject}
                        </p>
                      </td>
                      <td className="order-3 block md:table-cell md:px-5 md:py-4">
                        <p className="break-all text-xs font-semibold text-[#1E2C35]">
                          {item.recipient_email}
                        </p>
                        <p className="text-xs text-[#6E808C]">
                          {item.user_full_name}
                        </p>
                      </td>
                      <td className="order-4 block text-xs md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <div className="flex flex-wrap items-center gap-x-2 md:block">
                          <span className="font-mono font-medium text-[#1E2C35]">
                            {item.booking_reference || "—"}
                          </span>
                          <span className="text-[#9AAAB5] md:hidden">&bull;</span>
                          <span className="text-[#6E808C]">
                            {item.flight_number || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="order-2 block md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <NotificationStatusBadge status={item.status} />
                      </td>
                      <td className="order-5 block text-xs text-[#6E808C] md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <p className="font-medium text-[#1E2C35]">
                          {item.attempt_count} attempt(s)
                        </p>
                        <p>{formatDateTime(item.created_at)}</p>
                      </td>
                      <td className="order-6 block md:table-cell md:max-w-xs md:px-5 md:py-4">
                        {item.last_error ? (
                          <p className="line-clamp-2 font-mono text-xs text-rose-700">
                            {item.last_error}
                          </p>
                        ) : (
                          <span className="text-xs text-[#9AAAB5]">None</span>
                        )}
                      </td>
                      <td className="order-7 block pt-1 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:pt-4 md:text-right">
                        <div className="flex flex-wrap items-center gap-2 md:inline-flex">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="rounded-full px-3"
                            onClick={() => setSelectedNotification(item)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                          {item.status === "FAILED" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              className="rounded-full px-3"
                              disabled={retryMutation.isPending}
                              onClick={() => setConfirmRetryTarget(item)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Retry
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.count > PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 text-xs text-[#5E717D] sm:px-6">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} notifications){isFetching ? " • Updating..." : ""}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <NotificationDetailsModal
        notification={selectedNotification}
        isRetrying={retryMutation.isPending}
        onClose={() => setSelectedNotification(null)}
        onRequestRetry={(target) => setConfirmRetryTarget(target)}
      />

      {confirmRetryTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="retry-confirm-title"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-2xl sm:p-6">
            <h3
              id="retry-confirm-title"
              className="font-serif-display text-lg font-semibold text-[#1E2C35]"
            >
              Confirm Notification Retry
            </h3>
            <p className="mt-2 text-sm text-[#506573]">
              Requeue delivery of{" "}
              <span className="font-semibold text-[#1E2C35]">
                {confirmRetryTarget.notification_type}
              </span>{" "}
              email to{" "}
              <span className="break-all font-medium text-[#1E2C35]">
                {confirmRetryTarget.recipient_email}
              </span>
              ? The original idempotency identity will be preserved.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-3">
              <Button
                type="button"
                variant="secondary"
                className="rounded-full px-5"
                disabled={retryMutation.isPending}
                onClick={() => setConfirmRetryTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                className="rounded-full px-5"
                isLoading={retryMutation.isPending}
                disabled={retryMutation.isPending}
                onClick={handleConfirmRetry}
              >
                Confirm Retry
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

