import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  DollarSign,
  Eye,
  Plane,
  Radio,
  RefreshCw,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ApprovalStatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { BookingStatusBadge } from "@/features/bookings/components/BookingStatusBadge";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
} from "@/utils/formatters";
import { AdminConsoleHeader } from "../components/AdminConsoleHeader";
import {
  BookingTrendsChart,
  StatusDistributionCard,
  TopRoutesCard,
} from "../components/DashboardCharts";
import { useAdminDashboardStats } from "../hooks/useAdminDashboard";

export function AdminDashboardPage() {
  const [days, setDays] = useState(14);

  const { data, isLoading, isFetching, isError, refetch } =
    useAdminDashboardStats(days);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminConsoleHeader
        kicker="Operations Overview"
        title="Admin Dashboard"
        description="Platform metrics, user approval queue, flight inventory telemetry, and simulated revenue ledger."
        actions={
          <>
            <select
              aria-label="Select trend window"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
            <Button
              variant="secondary"
              size="sm"
              className="rounded-full px-4 py-2"
              isLoading={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#5C7A8C]" />
              Refresh
            </Button>
          </>
        }
      />

      {isLoading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl border border-[#D5E0E6] bg-white/80 p-6"
              />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-64 animate-pulse rounded-2xl border border-[#D5E0E6] bg-white/80 p-6" />
            <div className="h-64 animate-pulse rounded-2xl border border-[#D5E0E6] bg-white/80 p-6" />
          </div>
        </div>
      ) : isError || !data ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-rose-700">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold">
                Unable to load admin dashboard
              </h2>
              <p className="mt-1 text-sm">
                Could not retrieve aggregated platform metrics.
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            className="rounded-full px-5"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* Primary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                  Simulated Revenue
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] text-[#334856]">
                  <DollarSign className="h-4 w-4 text-emerald-700" />
                </span>
              </div>
              <p className="font-serif-display mt-3 text-3xl font-semibold tabular-nums text-[#1E2C35]">
                {formatCurrency(data.bookings.simulated_booking_revenue)}
              </p>
              <p className="mt-1.5 text-xs text-[#6E808C]">
                From {data.bookings.confirmed_bookings} confirmed booking(s)
              </p>
            </article>

            <article className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                  Registered Users
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] text-[#334856]">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <p className="font-serif-display mt-3 text-3xl font-semibold tabular-nums text-[#1E2C35]">
                {data.users.total_users}
              </p>
              <p className="mt-1.5 text-xs text-[#6E808C]">
                <span className="font-semibold text-amber-700">
                  {data.users.pending_users} pending
                </span>{" "}
                &bull; {data.users.approved_users} approved &bull;{" "}
                {data.users.rejected_users} rejected
              </p>
            </article>

            <article className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                  Active Schedules
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] text-[#334856]">
                  <Plane className="h-4 w-4" />
                </span>
              </div>
              <p className="font-serif-display mt-3 text-3xl font-semibold tabular-nums text-[#1E2C35]">
                {data.flights.total_flights}
              </p>
              <p className="mt-1.5 text-xs text-[#6E808C]">
                <span className="font-semibold text-emerald-700">
                  {data.flights.upcoming_flights} upcoming
                </span>{" "}
                &bull; {data.flights.cancelled_flights} cancelled
              </p>
            </article>

            <article className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                  Total Bookings
                </p>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] text-[#334856]">
                  <Briefcase className="h-4 w-4" />
                </span>
              </div>
              <p className="font-serif-display mt-3 text-3xl font-semibold tabular-nums text-[#1E2C35]">
                {data.bookings.total_bookings}
              </p>
              <p className="mt-1.5 text-xs text-[#6E808C]">
                {data.bookings.confirmed_bookings} confirmed &bull;{" "}
                {data.bookings.pending_payment_bookings} pending &bull;{" "}
                {data.bookings.cancelled_bookings + data.bookings.failed_bookings}{" "}
                closed
              </p>
            </article>
          </div>

          {/* Trends & Top Routes */}
          <div className="grid gap-6 lg:grid-cols-2">
            <BookingTrendsChart
              trends={data.booking_trends}
              days={data.trend_days}
            />
            <TopRoutesCard routes={data.top_routes} />
          </div>

          {/* Distributions */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <StatusDistributionCard
              title="Booking Statuses"
              subtitle="Breakdown across all reservations"
              items={data.booking_status_distribution}
            />
            <StatusDistributionCard
              title="Payment Outcomes"
              subtitle="Simulated gateway settlements"
              items={data.payment_status_distribution}
            />
            <StatusDistributionCard
              title="Flight Operations"
              subtitle="Current schedule status mix"
              items={data.flight_status_distribution}
            />
          </div>

          {/* Flight Data Provider Health */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D5E0E6] bg-white text-[#334856]">
                  <Radio className="h-4 w-4 text-[#5C7A8C]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#1E2C35]">
                    Flight Data Provider Health ({data.provider_health.provider})
                  </h2>
                  <p className="text-xs text-[#5E717D]">
                    External synchronization telemetry without exposing credentials
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                  data.provider_health.enabled
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-[#D5E0E6] bg-white text-[#5E717D]"
                }`}
              >
                {data.provider_health.enabled
                  ? "Enabled"
                  : "Disabled / Local Fallback"}
              </span>
            </div>

            <dl className="grid gap-4 p-4 text-xs sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                  Last Request
                </dt>
                <dd className="mt-1.5 font-semibold text-[#1E2C35]">
                  {data.provider_health.last_request_succeeded === null
                    ? "Not run yet"
                    : data.provider_health.last_request_succeeded
                      ? "Succeeded"
                      : "Failed"}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                  Last Successful Sync
                </dt>
                <dd className="mt-1.5 font-medium text-[#1E2C35]">
                  {data.provider_health.last_successful_sync
                    ? formatDateTime(data.provider_health.last_successful_sync)
                    : "—"}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                  Flights Synchronized
                </dt>
                <dd className="mt-1.5 font-semibold tabular-nums text-[#1E2C35]">
                  {data.provider_health.synced_flights_count}
                </dd>
              </div>
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                  Last Error
                </dt>
                <dd className="mt-1.5 break-words font-medium text-rose-700">
                  {data.provider_health.last_error || "None"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Recent Registrations */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-[#1E2C35]">
                Recent Registrations
              </h2>
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#334856] hover:text-[#1E2C35]"
              >
                Manage All Users
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="p-4 sm:p-6">
              {data.recent_registrations.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6E808C]">
                  No users registered yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.recent_registrations.map((account) => (
                    <div
                      key={account.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1E2C35]">
                          {account.first_name} {account.last_name}
                        </p>
                        <p className="truncate text-xs text-[#6E808C]">
                          {account.email} &bull;{" "}
                          {formatDateShort(account.date_joined)}
                        </p>
                      </div>
                      <ApprovalStatusBadge status={account.approval_status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Recent Bookings */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-[#1E2C35]">
                Recent Bookings
              </h2>
              <Link
                to="/admin/bookings"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#334856] hover:text-[#1E2C35]"
              >
                Open Booking Ledger
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.recent_bookings.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6E808C]">
                No bookings created yet.
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#E6EDF1] md:hidden">
                  {data.recent_bookings.map((booking) => (
                    <div key={booking.id} className="space-y-2.5 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#1E2C35]">
                          {booking.booking_reference}
                        </span>
                        <BookingStatusBadge status={booking.booking_status} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1E2C35]">
                          {booking.user_full_name}
                        </p>
                        <p className="break-all text-[#6E808C]">
                          {booking.user_email}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F4F6] pt-2">
                        <div>
                          <p className="font-medium text-[#1E2C35]">
                            {booking.flight.flight_number} ({booking.flight.origin_iata} &rarr;{" "}
                            {booking.flight.destination_iata})
                          </p>
                          <p className="text-[11px] text-[#6E808C]">
                            {formatDateTime(booking.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold tabular-nums text-[#1E2C35]">
                            {formatCurrency(booking.total_amount)}
                          </span>
                          <Link
                            to={`/admin/bookings/${booking.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-[#E6EDF1] text-left text-sm">
                  <thead className="bg-[#FAFBFB] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                    <tr>
                      <th className="px-6 py-3">Reference</th>
                      <th className="px-6 py-3">Passenger</th>
                      <th className="px-6 py-3">Route</th>
                      <th className="px-6 py-3">Amount</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3 text-right">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EDF1] bg-white">
                    {data.recent_bookings.map((booking) => (
                      <tr key={booking.id} className="hover:bg-[#FAFBFB]">
                        <td className="whitespace-nowrap px-6 py-3.5">
                          <p className="font-mono text-xs font-bold text-[#1E2C35]">
                            {booking.booking_reference}
                          </p>
                          <p className="text-[11px] text-[#6E808C]">
                            {formatDateTime(booking.created_at)}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-xs">
                          <p className="font-semibold text-[#1E2C35]">
                            {booking.user_full_name}
                          </p>
                          <p className="text-[#6E808C]">{booking.user_email}</p>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-xs font-medium text-[#1E2C35]">
                          {booking.flight.flight_number} (
                          {booking.flight.origin_iata} &rarr;{" "}
                          {booking.flight.destination_iata})
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-xs font-semibold tabular-nums text-[#1E2C35]">
                          {formatCurrency(booking.total_amount)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5">
                          <BookingStatusBadge status={booking.booking_status} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          <Link
                            to={`/admin/bookings/${booking.id}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
