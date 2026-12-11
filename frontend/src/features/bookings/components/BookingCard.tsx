import { ArrowRight, Calendar, CreditCard, Plane, Users, XCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
} from "@/utils/formatters";
import type { Booking } from "../types/booking.types";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "./BookingStatusBadge";

interface BookingCardProps {
  booking: Booking;
  onRequestCancel: (booking: Booking) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  return (
    <Card className="p-5 transition-shadow hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3 lg:flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-900">
              {booking.booking_reference}
            </span>
            <BookingStatusBadge status={booking.booking_status} />
            {booking.payment ? (
              <PaymentStatusBadge status={booking.payment.payment_status} />
            ) : (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Unpaid
              </span>
            )}
            <span className="text-xs text-slate-400">
              Booked {formatDateShort(booking.created_at)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Plane className="h-4 w-4 text-sky-600" />
            <span className="text-sm font-bold text-slate-900">
              {booking.flight.airline} &bull; {booking.flight.flight_number}
            </span>
            <FlightStatusBadge status={booking.flight.flight_status} />
          </div>

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Route
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-slate-900">
                <span>{booking.flight.origin_iata}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span>{booking.flight.destination_iata}</span>
              </p>
              <p className="truncate text-xs text-slate-500">
                {booking.flight.origin} to {booking.flight.destination}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase text-slate-500">
                Schedule
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Dep: {formatDateTime(booking.flight.departure_time)}
              </p>
              <p className="text-xs text-slate-500">
                Arr: {formatDateTime(booking.flight.arrival_time)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 lg:w-64 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-xl font-bold text-slate-900">
              {formatCurrency(booking.total_amount)}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {booking.seats} seat(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link
              to={`/my-trips/${booking.id}`}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View Details
            </Link>

            {booking.booking_status === "PENDING_PAYMENT" && (
              <Link
                to={`/bookings/${booking.id}/payment`}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Pay Now
              </Link>
            )}

            {booking.can_cancel && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => onRequestCancel(booking)}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

