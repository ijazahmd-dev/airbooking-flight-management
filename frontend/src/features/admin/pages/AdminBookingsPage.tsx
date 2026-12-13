import { Briefcase, Eye, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "@/features/bookings/components/BookingStatusBadge";
import type {
  BookingOrdering,
  BookingStatus,
  PaymentStatus,
} from "@/features/bookings/types/booking.types";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import { AdminConsoleHeader } from "../components/AdminConsoleHeader";
import { useAdminBookings } from "../hooks/useAdminBookings";

export function AdminBookingsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [bookingStatus, setBookingStatus] = useState<BookingStatus | "">("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const [tripType, setTripType] = useState<"upcoming" | "past" | "">("");
  const [ordering, setOrdering] = useState<BookingOrdering>("-created_at");

  const { data, isLoading, isFetching, isError } = useAdminBookings({
    page,
    page_size: 10,
    search,
    booking_status: bookingStatus,
    payment_status: paymentStatus,
    trip_type: tripType,
    ordering,
  });

  const handleReset = () => {
    setPage(1);
    setSearch("");
    setBookingStatus("");
    setPaymentStatus("");
    setTripType("");
    setOrdering("-created_at");
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminConsoleHeader
        kicker="Reservations Ledger"
        title="Booking Management"
        description="Inspect platform reservations, traveler accounts, and payment transaction outcomes. Financial snapshots are read-only."
      />

      {/* Filter Bar */}
      <section className="rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:items-end">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-bookings-search"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Search Ledger
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
              <input
                id="admin-bookings-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Ref, email, flight..."
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-9 pr-3 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-bookings-status"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Booking Status
            </label>
            <select
              id="admin-bookings-status"
              aria-label="Filter by booking status"
              value={bookingStatus}
              onChange={(e) => {
                setBookingStatus(e.target.value as BookingStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value="">All Booking Statuses</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-bookings-payment"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Payment Status
            </label>
            <select
              id="admin-bookings-payment"
              aria-label="Filter by payment status"
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value as PaymentStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value="">All Payment Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-bookings-timeframe"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Timeframe
            </label>
            <select
              id="admin-bookings-timeframe"
              aria-label="Filter by trip timeframe"
              value={tripType}
              onChange={(e) => {
                setTripType(e.target.value as "upcoming" | "past" | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value="">All Timeframes</option>
              <option value="upcoming">Upcoming Flights</option>
              <option value="past">Past Flights</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Sort Order
            </span>
            <div className="flex gap-2">
              <select
                aria-label="Sort admin bookings"
                value={ordering}
                onChange={(e) => {
                  setOrdering(e.target.value as BookingOrdering);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              >
                <option value="-created_at">Newest First</option>
                <option value="created_at">Oldest First</option>
                <option value="flight__departure_time">Earliest Departure</option>
                <option value="-total_amount">Highest Amount</option>
              </select>
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl px-3"
                onClick={handleReset}
                title="Reset filters"
              >
                <RotateCcw className="h-4 w-4 text-[#5C7A8C]" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Bookings Ledger Table */}
      <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Failed to load bookings. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <Briefcase className="h-6 w-6" />
            </div>
            <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
              No bookings found
            </p>
            <p className="text-xs text-[#6E808C]">
              Try clearing or adjusting the search filters.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#E6EDF1] md:hidden">
              {data.results.map((booking) => (
                <div key={booking.id} className="space-y-3 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#1E2C35]">
                      {booking.booking_reference}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <BookingStatusBadge status={booking.booking_status} />
                      {booking.payment ? (
                        <PaymentStatusBadge
                          status={booking.payment.payment_status}
                        />
                      ) : (
                        <span className="text-[11px] text-[#9AAAB5]">Unpaid</span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1E2C35]">
                      {booking.user_full_name}
                    </p>
                    <p className="break-all text-[#6E808C]">
                      {booking.user_email}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3">
                    <div>
                      <p className="font-semibold text-[#1E2C35]">
                        {booking.flight.flight_number} ({booking.flight.origin_iata} &rarr;{" "}
                        {booking.flight.destination_iata})
                      </p>
                      <p className="text-[11px] text-[#6E808C]">
                        {formatDateTime(booking.flight.departure_time)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-[#1E2C35]">
                        {formatCurrency(booking.total_amount)}
                      </p>
                      <p className="text-[11px] text-[#6E808C]">
                        {booking.seats} seat(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6E808C]">
                      Created {formatDateTime(booking.created_at)}
                    </span>
                    <Link
                      to={`/admin/bookings/${booking.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-[#E6EDF1] text-left text-sm">
                <thead className="bg-[#F8FAFB] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  <tr>
                    <th className="px-5 py-3.5">Reference</th>
                    <th className="px-5 py-3.5">Passenger</th>
                    <th className="px-5 py-3.5">Flight</th>
                    <th className="px-5 py-3.5">Seats / Total</th>
                    <th className="px-5 py-3.5">Booking Status</th>
                    <th className="px-5 py-3.5">Payment</th>
                    <th className="px-5 py-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EDF1] bg-white">
                  {data.results.map((booking) => (
                    <tr key={booking.id} className="hover:bg-[#FAFBFB]">
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-mono text-xs font-bold text-[#1E2C35]">
                          {booking.booking_reference}
                        </p>
                        <p className="text-[11px] text-[#6E808C]">
                          {formatDateTime(booking.created_at)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold text-[#1E2C35]">
                          {booking.user_full_name}
                        </p>
                        <p className="text-xs text-[#6E808C]">
                          {booking.user_email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold text-[#1E2C35]">
                          {booking.flight.flight_number} (
                          {booking.flight.origin_iata} &rarr;{" "}
                          {booking.flight.destination_iata})
                        </p>
                        <p className="text-xs text-[#6E808C]">
                          Dep: {formatDateTime(booking.flight.departure_time)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold tabular-nums text-[#1E2C35]">
                          {formatCurrency(booking.total_amount)}
                        </p>
                        <p className="text-xs text-[#6E808C]">
                          {booking.seats} seat(s)
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <BookingStatusBadge status={booking.booking_status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {booking.payment ? (
                          <div className="space-y-1">
                            <PaymentStatusBadge
                              status={booking.payment.payment_status}
                            />
                            <p className="font-mono text-[11px] text-[#6E808C]">
                              {booking.payment.payment_method}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-[#9AAAB5]">Unpaid</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <Link
                          to={`/admin/bookings/${booking.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.count > 10 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 text-xs text-[#5E717D] sm:px-6">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} bookings){isFetching ? " • Updating..." : ""}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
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
    </div>
  );
}
