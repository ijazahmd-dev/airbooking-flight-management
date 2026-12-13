import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Clock,
  CreditCard,
  MessageSquarePlus,
  Pencil,
  Plane,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import { ReviewSubmissionModal } from "@/features/reviews/components/ReviewSubmissionModal";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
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
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const reviewEligibility = booking.review_eligibility ?? "NOT_ELIGIBLE";
  const existingReview = booking.review ?? null;
  const delayMinutes = booking.flight.departure_delay_minutes ?? null;
  const updatedDepartureIso =
    booking.flight.estimated_departure_time ??
    (delayMinutes && delayMinutes > 0
      ? new Date(
          new Date(booking.flight.departure_time).getTime() +
            delayMinutes * 60_000,
        ).toISOString()
      : null);

  return (
    <article className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs transition hover:border-[#B7CCD8] hover:shadow-sm">
      {/* Architectural Top Meta Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-[#D5E0E6] bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#1E2C35]">
            {booking.booking_reference}
          </span>
          <BookingStatusBadge status={booking.booking_status} />
          {booking.payment ? (
            <PaymentStatusBadge status={booking.payment.payment_status} />
          ) : (
            <span className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-2.5 py-0.5 text-xs font-medium text-[#5E717D]">
              Unpaid
            </span>
          )}
          {reviewEligibility === "ELIGIBLE" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              Review Available
            </span>
          )}
          {reviewEligibility === "SUBMITTED" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
              Reviewed {existingReview ? `(${existingReview.rating}/5)` : ""}
            </span>
          )}
          {booking.booking_status === "CONFIRMED" &&
            reviewEligibility === "NOT_ELIGIBLE" && (
              <span className="inline-flex items-center rounded-full border border-[#E6EDF1] bg-white px-2.5 py-0.5 text-xs text-[#6E808C]">
                Not Yet Available
              </span>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#6E808C]">
            Booked {formatDateShort(booking.created_at)}
          </span>
          <span className="text-[#D5E0E6]">&bull;</span>
          <FlightStatusBadge status={booking.flight.flight_status} />
        </div>
      </div>

          {/* Main Itinerary + Fare Row */}
      {booking.flight.flight_status === "DELAYED" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/85 px-5 py-2.5 text-xs text-amber-950 sm:px-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong className="font-semibold">Flight Delayed</strong>
              {delayMinutes && delayMinutes > 0
                ? ` (+${delayMinutes} min)`
                : ""}
              {updatedDepartureIso
                ? ` • Updated departure: ${formatDateTime(updatedDepartureIso)}`
                : ""}
            </span>
          </div>
          <Link
            to={`/flights/${booking.flight.id}`}
            className="font-semibold text-amber-900 underline hover:text-amber-950"
          >
            Live Flight Details
          </Link>
        </div>
      )}

      {booking.flight.flight_status === "CANCELLED" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 bg-rose-50/85 px-5 py-2.5 text-xs text-rose-950 sm:px-6">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong className="font-semibold">Flight Cancelled Alert:</strong>{" "}
              {booking.flight.airline} {booking.flight.flight_number} is
              cancelled. Please contact {booking.flight.airline} directly for
              assistance.
            </span>
          </div>
          <Link
            to={`/flights/${booking.flight.id}`}
            className="font-semibold text-rose-900 underline hover:text-rose-950"
          >
            Flight Status
          </Link>
        </div>
      )}

      <div className="flex flex-col gap-5 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-4 lg:flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D5E0E6] bg-[#F8FAFB] text-xs font-bold tracking-wider text-[#334856]">
              {booking.flight.airline_iata || "AB"}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                {booking.flight.airline}
              </p>
              <p className="text-xs text-[#6E808C]">
                Flight {booking.flight.flight_number}
              </p>
            </div>
          </div>

          <div className="grid gap-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:grid-cols-3 sm:items-center">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Departure
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#1E2C35]">
                {booking.flight.origin_iata} &bull;{" "}
                {formatTimeShort(booking.flight.departure_time)}
              </p>
              <p className="truncate text-xs text-[#506573]">
                {booking.flight.origin}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                {formatDateTime(booking.flight.departure_time)}
              </p>
            </div>

            <div className="flex flex-col items-start sm:items-center">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F4] px-2.5 py-0.5 text-[11px] font-medium text-[#4B616E]">
                <Clock className="h-3 w-3 text-[#5C7A8C]" />
                {formatFlightDuration(booking.flight.duration_minutes)}
              </span>
              <div className="my-2 flex w-full max-w-[130px] items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
                <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                <Plane className="h-3.5 w-3.5 text-[#334856]" />
                <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#6E808C]">
                <Users className="h-3 w-3 text-[#7C9BAE]" />
                {booking.seats} {booking.seats === 1 ? "seat" : "seats"}
              </span>
            </div>

            <div className="min-w-0 sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                Arrival
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#1E2C35]">
                {booking.flight.destination_iata} &bull;{" "}
                {formatTimeShort(booking.flight.arrival_time)}
              </p>
              <p className="truncate text-xs text-[#506573]">
                {booking.flight.destination}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                {formatDateTime(booking.flight.arrival_time)}
              </p>
            </div>
          </div>
        </div>

        {/* Fare & Actions Rail */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E6EDF1] pt-4 lg:w-64 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Total Fare
            </p>
            <p className="font-serif-display text-3xl font-semibold tabular-nums leading-tight text-[#1E2C35]">
              {formatCurrency(booking.total_amount)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6E808C]">
              {formatCurrency(booking.unit_price)} &times; {booking.seats} seat(s)
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
            <Link
              to={`/my-trips/${booking.id}`}
              className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              View Details
              <ArrowRight className="h-3 w-3" />
            </Link>

            {booking.booking_status === "PENDING_PAYMENT" && (
              <Link
                to={`/bookings/${booking.id}/payment`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#273843]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Pay Now
              </Link>
            )}

            {reviewEligibility === "ELIGIBLE" && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="rounded-full px-3.5"
                onClick={() => setReviewModalOpen(true)}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Write Review
              </Button>
            )}

            {reviewEligibility === "SUBMITTED" && existingReview && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="rounded-full px-3.5"
                onClick={() => setReviewModalOpen(true)}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Review
              </Button>
            )}

            {booking.can_cancel && (
              <Button
                size="sm"
                variant="danger"
                className="rounded-full px-3.5"
                onClick={() => onRequestCancel(booking)}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            )}
          </div>
        </div>
      </div>
      <ReviewSubmissionModal
        booking={reviewModalOpen ? booking : null}
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
      />
    </article>
  );
}
