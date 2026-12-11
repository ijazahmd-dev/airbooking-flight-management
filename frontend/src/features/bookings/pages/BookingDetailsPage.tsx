import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  CreditCard,
  Plane,
  Receipt,
  UserCircle2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import {
  formatCurrency,
  formatDateTime,
  formatFlightDuration,
} from "@/utils/formatters";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "../components/BookingStatusBadge";
import { CancelBookingModal } from "../components/CancelBookingModal";
import { useBookingDetail, useCancelBookingMutation } from "../hooks/useBookings";

export function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: booking, isLoading, isError } = useBookingDetail(id);
  const cancelMutation = useCancelBookingMutation();
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  if (isLoading) {
    return <LoadingScreen message="Loading booking details..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              This booking does not exist or you do not have permission to view it.
            </p>
          </div>
        </Card>
        <Link
          to="/my-trips"
          className="inline-flex items-center gap-2 text-sm font-medium text-sky-600 hover:text-sky-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Trips
        </Link>
      </div>
    );
  }

  const handleConfirmCancel = async () => {
    try {
      await cancelMutation.mutateAsync(booking.id);
      setConfirmCancelOpen(false);
    } catch {
      // Handled by mutation toast
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/my-trips"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Trips
      </Link>

      {booking.booking_status === "FAILED" && (
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-4 text-sm text-rose-800">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Payment Failed</p>
            <p className="mt-0.5 text-xs">
              {booking.payment?.failure_reason ||
                "The simulated payment did not succeed. Reserved seats were automatically released back to the flight."}
            </p>
          </div>
        </Card>
      )}

      {booking.booking_status === "CANCELLED" && (
        <Card className="flex items-start gap-3 border-slate-200 bg-slate-100 p-4 text-sm text-slate-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
          <div>
            <p className="font-semibold text-slate-900">Booking Cancelled</p>
            <p className="mt-0.5 text-xs">
              This booking has been cancelled and its reserved seats were restored to flight availability.
            </p>
          </div>
        </Card>
      )}

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Booking Reference
            </p>
            <h1 className="font-mono text-2xl font-bold text-slate-900">
              {booking.booking_reference}
            </h1>
            <p className="text-xs text-slate-500">
              Created: {formatDateTime(booking.created_at)} &bull; Updated:{" "}
              {formatDateTime(booking.updated_at)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.booking_status} />
            {booking.payment && (
              <PaymentStatusBadge status={booking.payment.payment_status} />
            )}
          </div>
        </div>

        <div className="grid gap-6 border-b border-slate-200 py-6 md:grid-cols-2">
          <div className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Flight Itinerary
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Plane className="h-4 w-4 text-sky-600" />
              <span className="font-bold text-slate-900">
                {booking.flight.airline} &bull; {booking.flight.flight_number}
              </span>
              <FlightStatusBadge status={booking.flight.flight_status} />
            </div>

            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>{booking.flight.origin_iata}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span>{booking.flight.destination_iata}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {booking.flight.origin} &rarr; {booking.flight.destination}
              </p>
              <div className="mt-3 space-y-1 text-xs text-slate-600">
                <p className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Departure: {formatDateTime(booking.flight.departure_time)}
                </p>
                <p className="block">
                  Arrival: {formatDateTime(booking.flight.arrival_time)}
                </p>
                <p className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  Duration: {formatFlightDuration(booking.flight.duration_minutes)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Passenger Account
              </h2>
              <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-3.5 text-sm">
                <UserCircle2 className="h-5 w-5 text-slate-500" />
                <div>
                  <p className="font-semibold text-slate-900">
                    {booking.user_full_name}
                  </p>
                  <p className="text-xs text-slate-500">{booking.user_email}</p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pricing Snapshot
              </h2>
              <dl className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <dt>Seats Reserved</dt>
                  <dd className="font-semibold text-slate-900">{booking.seats}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>Unit Price Snapshot</dt>
                  <dd className="font-medium text-slate-900">
                    {formatCurrency(booking.unit_price)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                  <dt>Total Amount</dt>
                  <dd>{formatCurrency(booking.total_amount)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        <div className="border-b border-slate-200 py-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Payment Details
          </h2>
          {booking.payment ? (
            <div className="mt-3 grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Transaction Reference</p>
                <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                  <Receipt className="h-3.5 w-3.5 text-slate-400" />
                  {booking.payment.transaction_reference}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Payment Method</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {booking.payment.payment_method}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Payment Status</p>
                <div className="mt-0.5">
                  <PaymentStatusBadge status={booking.payment.payment_status} />
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-600">
              No payment transaction recorded yet.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            {booking.booking_status === "PENDING_PAYMENT" && (
              <Link
                to={`/bookings/${booking.id}/payment`}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
              >
                <CreditCard className="h-4 w-4" />
                Continue to Payment
              </Link>
            )}

            {booking.can_cancel && (
              <Button
                variant="danger"
                onClick={() => setConfirmCancelOpen(true)}
              >
                <XCircle className="h-4 w-4" />
                Cancel Booking
              </Button>
            )}

            {booking.booking_status === "CONFIRMED" && !booking.can_cancel && (
              <span className="inline-flex items-center text-xs text-slate-500">
                Confirmed bookings cannot be cancelled after flight departure.
              </span>
            )}
          </div>

          <Link
            to={`/flights/${booking.flight.id}`}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View Flight Info
          </Link>
        </div>
      </Card>

      <CancelBookingModal
        booking={confirmCancelOpen ? booking : null}
        isCancelling={cancelMutation.isPending}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}

