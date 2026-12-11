import { Briefcase, Eye, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Booking Management
          </h1>
          <p className="text-sm text-slate-600">
            Inspect platform bookings, passenger accounts, and payment statuses. Financial snapshots are read-only.
          </p>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search ref, email, flight..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <select
            aria-label="Filter by booking status"
            value={bookingStatus}
            onChange={(e) => {
              setBookingStatus(e.target.value as BookingStatus | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Booking Statuses</option>
            <option value="PENDING_PAYMENT">Pending Payment</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value as PaymentStatus | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Payment Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILED">Failed</option>
          </select>

          <select
            aria-label="Filter by trip timeframe"
            value={tripType}
            onChange={(e) => {
              setTripType(e.target.value as "upcoming" | "past" | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Timeframes</option>
            <option value="upcoming">Upcoming Flights</option>
            <option value="past">Past Flights</option>
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Sort admin bookings"
              value={ordering}
              onChange={(e) => {
                setOrdering(e.target.value as BookingOrdering);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            >
              <option value="-created_at">Newest First</option>
              <option value="created_at">Oldest First</option>
              <option value="flight__departure_time">Earliest Departure</option>
              <option value="-total_amount">Highest Amount</option>
            </select>
            <Button
              type="button"
              variant="secondary"
              onClick={handleReset}
              title="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading platform bookings...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            Failed to load bookings. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Briefcase className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">
              No bookings found
            </p>
            <p className="text-xs text-slate-500">
              Try clearing or adjusting the search filters.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3">Passenger</th>
                    <th className="px-5 py-3">Flight</th>
                    <th className="px-5 py-3">Seats / Total</th>
                    <th className="px-5 py-3">Booking Status</th>
                    <th className="px-5 py-3">Payment</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {data.results.map((booking) => (
                    <tr key={booking.id} className="hover:bg-slate-50/75">
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          {booking.booking_reference}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatDateTime(booking.created_at)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {booking.user_full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {booking.user_email}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-medium text-slate-900">
                          {booking.flight.flight_number} ({booking.flight.origin_iata}{" "}
                          &rarr; {booking.flight.destination_iata})
                        </p>
                        <p className="text-xs text-slate-500">
                          Dep: {formatDateTime(booking.flight.departure_time)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {formatCurrency(booking.total_amount)}
                        </p>
                        <p className="text-xs text-slate-500">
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
                            <p className="font-mono text-[11px] text-slate-400">
                              {booking.payment.payment_method}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unpaid</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <Link
                          to={`/my-trips/${booking.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
              <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages} ({data.count} bookings)
                  {isFetching ? " • Updating..." : ""}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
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
      </Card>
    </div>
  );
}

