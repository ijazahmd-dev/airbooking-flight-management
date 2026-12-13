import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Plane,
  PlaneTakeoff,
  Radio,
  ShieldCheck,
  UserCircle2,
} from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { useAuth } from "@/features/auth/context/AuthContext";
import { BookingStatusBadge } from "@/features/bookings/components/BookingStatusBadge";
import { useBookings } from "@/features/bookings/hooks/useBookings";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";

const QUICK_ROUTES = [
  { from: "COK", to: "DEL", label: "Kochi → New Delhi" },
  { from: "DEL", to: "BOM", label: "New Delhi → Mumbai" },
  { from: "COK", to: "BKK", label: "Kochi → Bangkok" },
  { from: "BOM", to: "DXB", label: "Mumbai → Dubai" },
];

export function UserDashboardPage() {
  const { user, isAdmin } = useAuth();
  const { data: bookingsData, isLoading: bookingsLoading } = useBookings({
    mine: true,
    page: 1,
    page_size: 20,
    ordering: "-created_at",
  });

  const stats = useMemo(() => {
    const list = bookingsData?.results ?? [];
    const now = Date.now();
    const upcoming = list
      .filter(
        (b) =>
          (b.booking_status === "CONFIRMED" ||
            b.booking_status === "PENDING_PAYMENT") &&
          new Date(b.flight.departure_time).getTime() > now,
      )
      .sort(
        (a, b) =>
          new Date(a.flight.departure_time).getTime() -
          new Date(b.flight.departure_time).getTime(),
      );

    return {
      totalCount: bookingsData?.count ?? 0,
      upcomingCount: upcoming.length,
      confirmedCount: list.filter((b) => b.booking_status === "CONFIRMED").length,
      pendingCount: list.filter((b) => b.booking_status === "PENDING_PAYMENT")
        .length,
      nextTrip: upcoming[0] ?? null,
      recentTrips: list.slice(0, 3),
    };
  }, [bookingsData]);

  if (!user) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Editorial Greeting Banner */}
      <section className="overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-6 bg-gradient-to-r from-[#F8FAFB] via-white to-[#F4F7F9] px-5 py-6 sm:px-8 sm:py-7">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                Traveler Dashboard
              </span>
              <RoleBadge role={user.role} />
              <ApprovalStatusBadge status={user.approval_status} />
            </div>
            <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
              Welcome back, {user.first_name}
            </h1>
            <p className="max-w-xl text-sm text-[#506573]">
              Monitor upcoming departures, settle pending holds, track live AirLabs flight telemetry, and manage your account from one calm workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/flights"
              className="inline-flex items-center gap-2 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#273843]"
            >
              <PlaneTakeoff className="h-3.5 w-3.5" />
              Search Flights
            </Link>
            <Link
              to="/my-trips"
              className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              <Briefcase className="h-3.5 w-3.5 text-[#5C7A8C]" />
              My Trips
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              <UserCircle2 className="h-3.5 w-3.5 text-[#5C7A8C]" />
              Profile
            </Link>
            {isAdmin && (
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* 4 Personal Overview Metrics */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
            Upcoming Departures
          </p>
          <p className="font-serif-display mt-2 text-3xl font-semibold tabular-nums text-[#1E2C35]">
            {bookingsLoading ? "—" : stats.upcomingCount}
          </p>
          <p className="mt-1 text-xs text-[#6E808C]">
            Active future itineraries
          </p>
        </div>

        <div className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
            Confirmed Trips
          </p>
          <p className="font-serif-display mt-2 text-3xl font-semibold tabular-nums text-[#1E2C35]">
            {bookingsLoading ? "—" : stats.confirmedCount}
          </p>
          <p className="mt-1 text-xs text-[#6E808C]">
            Ticketed &amp; settled bookings
          </p>
        </div>

        <div className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
            Pending Payment
          </p>
          <p
            className={`font-serif-display mt-2 text-3xl font-semibold tabular-nums ${
              stats.pendingCount > 0 ? "text-amber-700" : "text-[#1E2C35]"
            }`}
          >
            {bookingsLoading ? "—" : stats.pendingCount}
          </p>
          <p className="mt-1 text-xs text-[#6E808C]">
            {stats.pendingCount > 0 ? (
              <Link
                to="/my-trips"
                className="font-medium text-[#334856] underline underline-offset-2"
              >
                Review holds in My Trips
              </Link>
            ) : (
              "No unpaid reservations"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
            Total Ledger Entries
          </p>
          <p className="font-serif-display mt-2 text-3xl font-semibold tabular-nums text-[#1E2C35]">
            {bookingsLoading ? "—" : stats.totalCount}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified account
          </p>
        </div>
      </section>

      {/* Main Two-Column Content */}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Featured Next Journey OR Quick Route Planner */}
          {bookingsLoading ? (
            <div className="h-48 animate-pulse rounded-2xl border border-[#D5E0E6] bg-white/80" />
          ) : stats.nextTrip ? (
            <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
                    Next Scheduled Departure
                  </span>
                  <span className="rounded-md border border-[#D5E0E6] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#1E2C35]">
                    {stats.nextTrip.booking_reference}
                  </span>
                </div>
                <BookingStatusBadge status={stats.nextTrip.booking_status} />
              </div>

              <div className="space-y-5 p-6">
                <div className="grid gap-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:grid-cols-3 sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                      Origin
                    </p>
                    <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#1E2C35]">
                      {stats.nextTrip.flight.origin_iata} &bull;{" "}
                      {formatTimeShort(stats.nextTrip.flight.departure_time)}
                    </p>
                    <p className="truncate text-xs text-[#506573]">
                      {stats.nextTrip.flight.origin}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                      {formatDateTime(stats.nextTrip.flight.departure_time)}
                    </p>
                  </div>

                  <div className="flex flex-col items-start sm:items-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F4] px-2.5 py-0.5 text-[11px] font-medium text-[#4B616E]">
                      <Clock className="h-3 w-3 text-[#5C7A8C]" />
                      {formatFlightDuration(
                        stats.nextTrip.flight.duration_minutes,
                      )}
                    </span>
                    <div className="my-2 flex w-full max-w-[130px] items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
                      <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                      <Plane className="h-3.5 w-3.5 text-[#334856]" />
                      <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
                    </div>
                    <span className="text-[11px] font-medium text-[#5E717D]">
                      {stats.nextTrip.flight.airline} &bull;{" "}
                      {stats.nextTrip.flight.flight_number}
                    </span>
                  </div>

                  <div className="min-w-0 sm:text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                      Destination
                    </p>
                    <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#1E2C35]">
                      {stats.nextTrip.flight.destination_iata} &bull;{" "}
                      {formatTimeShort(stats.nextTrip.flight.arrival_time)}
                    </p>
                    <p className="truncate text-xs text-[#506573]">
                      {stats.nextTrip.flight.destination}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                      {formatDateTime(stats.nextTrip.flight.arrival_time)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#5E717D]">
                    {stats.nextTrip.seats} reserved seat(s) &bull;{" "}
                    <span className="font-semibold text-[#1E2C35]">
                      {formatCurrency(stats.nextTrip.total_amount)}
                    </span>
                  </span>

                  <div className="flex flex-wrap gap-2">
                    {stats.nextTrip.booking_status === "PENDING_PAYMENT" ? (
                      <Link
                        to={`/bookings/${stats.nextTrip.id}/payment`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-4 py-2 text-xs font-medium text-white hover:bg-[#273843]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Complete Payment
                      </Link>
                    ) : (
                      <Link
                        to={`/flights/${stats.nextTrip.flight.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-4 py-2 text-xs font-medium text-white hover:bg-[#273843]"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        Track Live Status
                      </Link>
                    )}
                    <Link
                      to={`/my-trips/${stats.nextTrip.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] hover:bg-[#EEF2F4]"
                    >
                      Booking Dossier
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
              <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
                <h2 className="text-base font-semibold text-[#1E2C35]">
                  Plan Your Next Journey
                </h2>
                <p className="mt-0.5 text-xs text-[#5E717D]">
                  No upcoming departures queued yet. Jump directly into a popular route search.
                </p>
              </div>
              <div className="grid gap-3 p-6 sm:grid-cols-2">
                {QUICK_ROUTES.map((route) => (
                  <Link
                    key={`${route.from}-${route.to}`}
                    to={`/flights?origin=${route.from}&destination=${route.to}`}
                    className="group flex items-center justify-between rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 transition hover:border-[#9CB5C4] hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1E2C35]">
                        {route.from} &rarr; {route.to}
                      </p>
                      <p className="text-xs text-[#6E808C]">{route.label}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#7C9BAE] transition group-hover:translate-x-0.5 group-hover:text-[#334856]" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Recent Activity Feed */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-[#1E2C35]">
                  Recent Reservations
                </h2>
                <p className="mt-0.5 text-xs text-[#5E717D]">
                  Latest bookings recorded under your account.
                </p>
              </div>
              <Link
                to="/my-trips"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#334856] hover:text-[#1E2C35]"
              >
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stats.recentTrips.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6E808C]">
                Your booking history will appear here once you reserve a flight.
              </div>
            ) : (
              <ul className="divide-y divide-[#E6EDF1]">
                {stats.recentTrips.map((trip) => (
                  <li
                    key={trip.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 transition hover:bg-[#FAFBFB] sm:px-6"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1E2C35]">
                          {trip.booking_reference}
                        </span>
                        <BookingStatusBadge status={trip.booking_status} />
                      </div>
                      <p className="text-xs text-[#506573]">
                        {trip.flight.origin_iata} &rarr;{" "}
                        {trip.flight.destination_iata} &bull;{" "}
                        {trip.flight.airline} {trip.flight.flight_number} &bull;{" "}
                        {formatDateShort(trip.flight.departure_time)}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-serif-display text-xl font-semibold tabular-nums text-[#1E2C35]">
                        {formatCurrency(trip.total_amount)}
                      </span>
                      <Link
                        to={`/my-trips/${trip.id}`}
                        className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#334856] hover:bg-[#EEF2F4]"
                      >
                        Inspect
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Sidebar: Account Security & Shortcuts */}
        <aside className="min-w-0 space-y-5">
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <div className="flex items-center gap-2 text-[#1E2C35]">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold">Account &amp; Session</h2>
              </div>
            </div>

            <div className="space-y-4 p-4 text-xs sm:p-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  Signed In As
                </p>
                <p className="mt-1 break-all font-medium text-[#1E2C35]">{user.email}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#E6EDF1] pt-3 sm:grid-cols-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                    Member Since
                  </p>
                  <p className="mt-1 flex items-center gap-1 font-medium text-[#1E2C35]">
                    <Calendar className="h-3 w-3 text-[#7C9BAE]" />
                    {formatDateShort(user.date_joined)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                    Session Security
                  </p>
                  <p className="mt-1 font-medium text-[#1E2C35]">
                    In-Memory JWT
                  </p>
                </div>
              </div>

              <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3 leading-relaxed text-[#5E717D]">
                Authenticated with short-lived in-memory access tokens and CSRF-protected HttpOnly refresh rotation across page reloads.
              </p>

              <Link
                to="/profile"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
              >
                Manage Account Profile
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
