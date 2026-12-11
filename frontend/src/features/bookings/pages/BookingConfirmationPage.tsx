import { AlertCircle, CheckCircle2, Plane, Receipt } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Card } from "@/components/ui/Card";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "../components/BookingStatusBadge";
import { useBookingDetail } from "../hooks/useBookings";

export function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: booking, isLoading, isError } = useBookingDetail(id);

  if (isLoading) {
    return <LoadingScreen message="Loading booking confirmation..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              We could not locate this booking confirmation.
            </p>
          </div>
        </Card>
        <Link
          to="/flights"
          className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          Search Flights
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                booking.booking_status === "CONFIRMED"
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-amber-50 text-amber-600"
              }`}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {booking.booking_status === "CONFIRMED"
                  ? "Booking Confirmed"
                  : "Booking Summary"}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Booking Reference:{" "}
                <span className="font-mono font-bold text-slate-900">
                  {booking.booking_reference}
                </span>
              </p>
            </div>
          </div>

          <BookingStatusBadge status={booking.booking_status} />
        </div>

        <div className="grid gap-6 border-b border-slate-200 py-6 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Flight Details
            </p>
            <div className="flex items-center gap-2">
              <Plane className="h-4 w-4 text-sky-600" />
              <span className="font-bold text-slate-900">
                {booking.flight.airline} &bull; {booking.flight.flight_number}
              </span>
              <FlightStatusBadge status={booking.flight.flight_status} />
            </div>
            <p className="text-sm font-medium text-slate-800">
              {booking.flight.origin_iata} ({booking.flight.origin}) &rarr;{" "}
              {booking.flight.destination_iata} ({booking.flight.destination})
            </p>
            <p className="text-xs text-slate-600">
              Departure: {formatDateTime(booking.flight.departure_time)}
            </p>
            <p className="text-xs text-slate-600">
              Arrival: {formatDateTime(booking.flight.arrival_time)}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Fare &amp; Payment
            </p>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Seats Reserved</dt>
                <dd className="font-semibold text-slate-900">{booking.seats}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Unit Price Snapshot</dt>
                <dd className="font-medium text-slate-900">
                  {formatCurrency(booking.unit_price)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-1.5">
                <dt className="font-semibold text-slate-900">Total Amount</dt>
                <dd className="font-bold text-slate-900">
                  {formatCurrency(booking.total_amount)}
                </dd>
              </div>
            </dl>

            {booking.payment && (
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <Receipt className="h-3.5 w-3.5" />
                    {booking.payment.payment_method}
                  </span>
                  <PaymentStatusBadge status={booking.payment.payment_status} />
                </div>
                <p className="mt-1 font-mono text-slate-500">
                  TXN: {booking.payment.transaction_reference}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {booking.booking_status === "PENDING_PAYMENT" ? (
            <Link
              to={`/bookings/${booking.id}/payment`}
              className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              Complete Payment
            </Link>
          ) : (
            <Link
              to="/flights"
              className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              Search More Flights
            </Link>
          )}
          <div className="flex flex-wrap gap-3">
            <Link
              to="/my-trips"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View My Trips
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}

