import {
  AlertCircle,
  Briefcase,
  Check,
  Clock,
  DollarSign,
  Eye,
  Plane,
  Radio,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { ApprovalStatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BookingStatusBadge } from "@/features/bookings/components/BookingStatusBadge";
import { formatCurrency, formatDateShort, formatDateTime } from "@/utils/formatters";
import {
  BookingTrendsChart,
  StatusDistributionCard,
  TopRoutesCard,
} from "../components/DashboardCharts";
import {
  UserApprovalConfirmModal,
  type PendingUserDecision,
} from "../components/UserApprovalConfirmModal";
import { useAdminDashboardStats } from "../hooks/useAdminDashboard";
import {
  useApproveUserMutation,
  useRejectUserMutation,
} from "../hooks/useAdminUsers";

export function AdminDashboardPage() {
  const [days, setDays] = useState(14);
  const [decision, setDecision] = useState<PendingUserDecision | null>(null);

  const { data, isLoading, isFetching, isError, refetch } =
    useAdminDashboardStats(days);
  const approveMutation = useApproveUserMutation();
  const rejectMutation = useRejectUserMutation();

  const handleConfirmDecision = async () => {
    if (!decision) return;
    try {
      if (decision.action === "approve") {
        await approveMutation.mutateAsync(decision.user.id);
      } else {
        await rejectMutation.mutateAsync(decision.user.id);
      }
      setDecision(null);
    } catch {
      // Handled by mutation toast
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <Card key={item} className="h-32 animate-pulse bg-slate-100/70 p-6" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="h-64 animate-pulse bg-slate-100/70 p-6" />
          <Card className="h-64 animate-pulse bg-slate-100/70 p-6" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">
              Unable to load admin dashboard
            </h1>
            <p className="mt-1 text-sm">
              Could not retrieve aggregated platform metrics.
            </p>
          </div>
        </div>
        <Button variant="secondary" onClick={() => void refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Platform operations, approval queue, booking analytics, and simulated revenue summary.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Select trend window"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
          <Button
            variant="secondary"
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Simulated Booking Revenue
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <DollarSign className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(data.bookings.simulated_booking_revenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Simulated revenue from {data.bookings.confirmed_bookings} confirmed booking(s) only
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Registered Users
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.users.total_users}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-semibold text-amber-700">
              {data.users.pending_users} pending
            </span>{" "}
            &bull; {data.users.approved_users} approved &bull;{" "}
            {data.users.rejected_users} rejected
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Flights
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Plane className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.flights.total_flights}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span className="font-semibold text-emerald-700">
              {data.flights.upcoming_flights} upcoming
            </span>{" "}
            &bull; {data.flights.cancelled_flights} cancelled
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Bookings
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Briefcase className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {data.bookings.total_bookings}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.bookings.confirmed_bookings} confirmed &bull;{" "}
            {data.bookings.pending_payment_bookings} pending &bull;{" "}
            {data.bookings.cancelled_bookings} cancelled &bull;{" "}
            {data.bookings.failed_bookings} failed
          </p>
        </Card>
      </div>

      {/* Trends & Top Routes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <BookingTrendsChart trends={data.booking_trends} days={data.trend_days} />
        <TopRoutesCard routes={data.top_routes} />
      </div>

      {/* Distributions */}
      <div className="grid gap-6 md:grid-cols-3">
        <StatusDistributionCard
          title="Booking Status Distribution"
          subtitle="Breakdown across all reservations"
          items={data.booking_status_distribution}
        />
        <StatusDistributionCard
          title="Payment Status Distribution"
          subtitle="Simulated payment transaction outcomes"
          items={data.payment_status_distribution}
        />
        <StatusDistributionCard
          title="Flight Status Distribution"
          subtitle="Current schedule statuses"
          items={data.flight_status_distribution}
        />
      </div>

      {/* Flight Data Provider Health */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radio className="h-5 w-5 text-sky-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Flight Data Provider Health ({data.provider_health.provider})
              </h2>
              <p className="text-xs text-slate-500">
                Status synchronization telemetry without exposing credentials
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              data.provider_health.enabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >
            {data.provider_health.enabled ? "Enabled" : "Disabled / Local Fallback"}
          </span>
        </div>

        <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-slate-500">Last Request</dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {data.provider_health.last_request_succeeded === null
                ? "Not run yet"
                : data.provider_health.last_request_succeeded
                  ? "Succeeded"
                  : "Failed"}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-slate-500">Last Successful Sync</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {data.provider_health.last_successful_sync
                ? formatDateTime(data.provider_health.last_successful_sync)
                : "—"}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-slate-500">Flights Synchronized</dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {data.provider_health.synced_flights_count}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-slate-500">Last Error</dt>
            <dd className="mt-1 truncate font-medium text-rose-700">
              {data.provider_health.last_error || "None"}
            </dd>
          </div>
        </dl>
      </Card>

      {/* Pending Approvals & Recent Registrations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold text-slate-900">
                Pending Approvals ({data.users.pending_users})
              </h2>
            </div>
            <Link
              to="/admin/users"
              className="text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              Manage All Users &rarr;
            </Link>
          </div>

          {data.pending_approvals.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              No pending user registrations at the moment.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.pending_approvals.map((applicant) => (
                <div
                  key={applicant.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {applicant.first_name} {applicant.last_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {applicant.email} &bull; Joined{" "}
                      {formatDateShort(applicant.date_joined)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        setDecision({ user: applicant, action: "approve" })
                      }
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        setDecision({ user: applicant, action: "reject" })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Recent Registrations
            </h2>
            <Link
              to="/admin/users"
              className="text-xs font-semibold text-sky-600 hover:text-sky-700"
            >
              View All &rarr;
            </Link>
          </div>

          {data.recent_registrations.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              No users registered yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.recent_registrations.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {account.first_name} {account.last_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {account.email} &bull; {formatDateShort(account.date_joined)}
                    </p>
                  </div>
                  <ApprovalStatusBadge status={account.approval_status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent Bookings */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">Recent Bookings</h2>
          <Link
            to="/admin/bookings"
            className="text-xs font-semibold text-sky-600 hover:text-sky-700"
          >
            Open Booking Management &rarr;
          </Link>
        </div>

        {data.recent_bookings.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No bookings created yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Reference</th>
                  <th className="px-6 py-3">Passenger</th>
                  <th className="px-6 py-3">Route</th>
                  <th className="px-6 py-3">Amount</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {data.recent_bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-slate-50/75">
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <p className="font-mono text-xs font-bold text-slate-900">
                        {booking.booking_reference}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatDateTime(booking.created_at)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-700">
                      <p className="font-medium text-slate-900">
                        {booking.user_full_name}
                      </p>
                      <p className="text-slate-500">{booking.user_email}</p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs font-medium text-slate-900">
                      {booking.flight.flight_number} ({booking.flight.origin_iata} &rarr;{" "}
                      {booking.flight.destination_iata})
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs font-semibold text-slate-900">
                      {formatCurrency(booking.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <BookingStatusBadge status={booking.booking_status} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <Link
                        to={`/my-trips/${booking.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
        )}
      </Card>

      <UserApprovalConfirmModal
        decision={decision}
        isSubmitting={approveMutation.isPending || rejectMutation.isPending}
        onClose={() => setDecision(null)}
        onConfirm={handleConfirmDecision}
      />
    </div>
  );
}

