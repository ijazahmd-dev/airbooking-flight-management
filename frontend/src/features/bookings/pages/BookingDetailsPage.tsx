import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  CreditCard,
  Luggage,
  MessageSquarePlus,
  Pencil,
  Plane,
  Printer,
  Radio,
  Receipt,
  ShieldCheck,
  Star,
  UserCircle2,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import { ReviewSubmissionModal } from "@/features/reviews/components/ReviewSubmissionModal";
import { StarRatingSelector } from "@/features/reviews/components/StarRatingSelector";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "../components/BookingStatusBadge";
import { CancelBookingModal } from "../components/CancelBookingModal";
import { ReservationCountdown } from "../components/ReservationCountdown";
import { useBookingDetail, useCancelBookingMutation } from "../hooks/useBookings";
import { loadBookingCheckoutDraft } from "../utils/bookingCheckoutSession";

export function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { isAdmin } = useAuth();
  const { data: booking, isLoading, isError } = useBookingDetail(id);
  const cancelMutation = useCancelBookingMutation();
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const backToPath = isAdmin ? "/admin/bookings" : "/my-trips";
  const backLabel = isAdmin ? "Back to Booking Management" : "Back to My Trips";

  const flightDelayMinutes = booking?.flight.departure_delay_minutes ?? null;
  const updatedDepartureIso =
    booking?.flight.estimated_departure_time ??
    (booking && flightDelayMinutes && flightDelayMinutes > 0
      ? new Date(
          new Date(booking.flight.departure_time).getTime() +
            flightDelayMinutes * 60_000,
        ).toISOString()
      : null);

  if (isLoading) {
    return <LoadingScreen message="Loading booking details..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              This booking does not exist or you do not have permission to view it.
            </p>
          </div>
        </div>
        <Link
          to={backToPath}
          className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] hover:bg-[#EEF2F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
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

  const checkoutDraft = loadBookingCheckoutDraft(booking.id);
  const passengerList =
    checkoutDraft && checkoutDraft.passengers.length > 0
      ? checkoutDraft.passengers
      : [booking.user_full_name || booking.user_email];
  const seatPreferenceText =
    checkoutDraft?.seatPreference === "WINDOW"
      ? "Window Request"
      : checkoutDraft?.seatPreference === "AISLE"
        ? "Aisle Request"
        : "Standard Allocation";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Top Bar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <Link
          to={backToPath}
          className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {booking.booking_status === "CONFIRMED" && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-semibold">Booking Confirmed</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Your booking is confirmed. A confirmation email will be sent to your registered email address ({booking.user_email}).
            </p>
          </div>
        </div>
      )}

      {booking.booking_status === "PENDING_PAYMENT" && (
            <ReservationCountdown createdAt={booking.created_at} />
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
          >
            <Printer className="h-3.5 w-3.5 text-[#5C7A8C]" />
            Print Itinerary
          </button>
        </div>
      </div>

      {/* Contextual Status Callouts */}
      {booking.flight.flight_status === "DELAYED" && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50/90 px-5 py-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Flight Schedule Delayed
                {flightDelayMinutes && flightDelayMinutes > 0
                  ? ` (+${flightDelayMinutes} minutes)`
                  : ""}
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Original scheduled departure:{" "}
                {formatDateTime(booking.flight.departure_time)}
                {updatedDepartureIso
                  ? ` • Updated departure: ${formatDateTime(updatedDepartureIso)}`
                  : ""}
                . Continue monitoring live flight status for further updates.
              </p>
            </div>
          </div>
          <FlightStatusBadge status="DELAYED" />
        </div>
      )}

      {booking.flight.flight_status === "CANCELLED" && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-rose-300 bg-rose-50/90 px-5 py-4 text-sm text-rose-950"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Flight Cancelled Notice</p>
              <p className="mt-0.5 text-xs text-rose-900">
                Flight {booking.flight.airline} {booking.flight.flight_number} has
                been marked CANCELLED. Your AirBooking reservation and simulated
                payment records remain unchanged — please contact{" "}
                {booking.flight.airline} directly for rebooking or travel
                assistance.
              </p>
            </div>
          </div>
          <FlightStatusBadge status="CANCELLED" />
        </div>
      )}

      {booking.booking_status === "CONFIRMED" && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-semibold">Booking Confirmed</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Your booking is confirmed. A confirmation email will be sent to your registered email address ({booking.user_email}).
            </p>
          </div>
        </div>
      )}

      {booking.booking_status === "PENDING_PAYMENT" && (
        <div className="print:hidden flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Awaiting Payment Settlement</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Your {booking.seats} seat(s) are temporarily reserved. Complete simulated payment before the 15-minute hold expires.
              </p>
            </div>
          </div>
          <Link
            to={`/bookings/${booking.id}/payment`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-4 py-2 text-xs font-medium text-white hover:bg-[#273843]"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Continue to Payment
          </Link>
        </div>
      )}

      {booking.booking_status === "FAILED" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/80 px-5 py-4 text-sm text-rose-800">
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Payment Failed</p>
              <p className="mt-0.5 text-xs">
                {booking.payment?.failure_reason ||
                  "The simulated payment did not succeed. Reserved seats were automatically released back to the flight."}
                {" "}
                A payment failure notification will be sent to your registered email address.
              </p>
            </div>
          </div>
          {!isAdmin && (
            <Link
              to={`/flights/${booking.flight.id}/book`}
              className="print:hidden inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-4 py-2 text-xs font-medium text-white hover:bg-[#273843]"
            >
              Book Flight Again
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {booking.booking_status === "CANCELLED" && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#D5E0E6] bg-white px-5 py-4 text-sm text-[#506573]">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#5C7A8C]" />
          <div>
            <p className="font-semibold text-[#1E2C35]">Booking Cancelled</p>
            <p className="mt-0.5 text-xs">
              This reservation has been cancelled and its reserved seats were restored to flight availability. A cancellation email will be sent to your registered email address.
            </p>
          </div>
        </div>
      )}

      {/* Editorial Booking Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6EDF1] pb-5">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            Reservation Dossier
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
              {booking.flight.origin_iata} &rarr; {booking.flight.destination_iata}
            </h1>
            <span className="rounded-lg border border-[#D5E0E6] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1E2C35]">
              {booking.booking_reference}
            </span>
          </div>
          <p className="text-xs text-[#6E808C]">
            Created {formatDateTime(booking.created_at)} &bull; Last updated{" "}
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

      {/* Main Two-Column Architecture */}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="space-y-6 lg:col-span-2">
          {/* Flight Itinerary Card */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D5E0E6] bg-white text-xs font-bold tracking-wider text-[#334856]">
                  {booking.flight.airline_iata || "AB"}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1E2C35]">
                      {booking.flight.airline}
                    </span>
                    <span className="rounded-full border border-[#D5E0E6] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#334856]">
                      {booking.flight.flight_number}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E808C]">
                    Economy Standard &bull; Direct Commercial Segment
                  </p>
                </div>
              </div>
              <FlightStatusBadge status={booking.flight.flight_status} />
            </div>

            <div className="space-y-5 p-6">
              <div className="grid gap-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-5 sm:grid-cols-3 sm:items-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                    Departure
                  </p>
                  <p className="mt-0.5 font-serif-display text-3xl font-semibold text-[#1E2C35]">
                    {booking.flight.origin_iata}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-[#1E2C35]">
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F4] px-3 py-0.5 text-[11px] font-medium text-[#4B616E]">
                    <Clock className="h-3 w-3 text-[#5C7A8C]" />
                    {formatFlightDuration(booking.flight.duration_minutes)}
                  </span>
                  <div className="my-2.5 flex w-full max-w-[140px] items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
                    <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                    <Plane className="h-3.5 w-3.5 text-[#334856]" />
                    <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-[#6E808C]">
                    {formatDateShort(booking.flight.departure_time)}
                  </span>
                </div>

                <div className="sm:text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                    Arrival
                  </p>
                  <p className="mt-0.5 font-serif-display text-3xl font-semibold text-[#1E2C35]">
                    {booking.flight.destination_iata}
                  </p>
                  <p className="text-sm font-semibold tabular-nums text-[#1E2C35]">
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

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#4D616E]">
                  <Briefcase className="h-4 w-4 shrink-0 text-[#5C7A8C]" />
                  <span>7 kg Cabin Carry-on Included</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#4D616E]">
                  <Luggage className="h-4 w-4 shrink-0 text-[#5C7A8C]" />
                  <span>23 kg Standard Checked Baggage</span>
                </div>
              </div>
            </div>
          </section>

          {/* Passenger Account & Traveler Roster Card */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#1E2C35]">
                  Traveler &amp; Account Manifest
                </h2>
                <p className="mt-0.5 text-xs text-[#5E717D]">
                  Account holder and passenger seat allocation details.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#334856]">
                <Users className="h-3.5 w-3.5 text-[#5C7A8C]" />
                {booking.seats} {booking.seats === 1 ? "Seat" : "Seats"}
              </span>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D5E0E6] bg-white text-[#5C7A8C]">
                    <UserCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1E2C35]">
                      {booking.user_full_name}
                    </p>
                    <p className="text-xs text-[#6E808C]">
                      {booking.user_email}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#EEF2F4] px-3 py-1 text-[11px] font-medium text-[#334856]">
                  {seatPreferenceText}
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  Passenger Roster
                </p>
                <ul className="divide-y divide-[#E6EDF1] rounded-xl border border-[#E6EDF1] bg-white text-xs">
                  {passengerList.map((name, idx) => (
                    <li
                      key={`${name}-${idx}`}
                      className="flex items-center justify-between px-4 py-2.5"
                    >
                      <span className="font-medium text-[#1E2C35]">
                        {idx + 1}. {name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#6E808C]">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Seat Hold {idx + 1}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Passenger Journey Review Section */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#1E2C35]">
                  Passenger Journey Review
                </h2>
                <p className="mt-0.5 text-xs text-[#5E717D]">
                  Share verified feedback after your flight arrives or lands.
                </p>
              </div>
              {booking.review_eligibility === "ELIGIBLE" && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                  Review Available
                </span>
              )}
              {booking.review_eligibility === "SUBMITTED" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                  Reviewed
                </span>
              )}
              {(booking.review_eligibility ?? "NOT_ELIGIBLE") === "NOT_ELIGIBLE" && (
                <span className="rounded-full border border-[#E6EDF1] bg-white px-3 py-1 text-xs text-[#6E808C]">
                  Not Yet Available
                </span>
              )}
            </div>

            <div className="p-6">
              {booking.review ? (
                <div className="space-y-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StarRatingSelector
                      value={booking.review.rating}
                      readOnly
                      size="md"
                      label="Your submitted flight rating"
                    />
                    <span className="text-xs text-[#6E808C]">
                      Submitted {formatDateShort(booking.review.created_at)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#334856]">
                    {booking.review.comment || (
                      <span className="italic text-[#7B8E9B]">
                        Rated without a written comment.
                      </span>
                    )}
                  </p>
                  {!isAdmin && (
                    <div className="pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="rounded-full px-4"
                        onClick={() => setReviewModalOpen(true)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Review
                      </Button>
                    </div>
                  )}
                </div>
              ) : booking.review_eligibility === "ELIGIBLE" && !isAdmin ? (
                <div className="flex flex-col gap-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#1E2C35]">
                      Your journey is complete — ready for feedback
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E808C]">
                      Help future passengers by rating cabin service, boarding,
                      and punctuality.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className="rounded-full px-5"
                    onClick={() => setReviewModalOpen(true)}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Write Review
                  </Button>
                </div>
              ) : (
                <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs text-[#6E808C]">
                  {booking.booking_status === "CONFIRMED"
                    ? "Reviews unlock automatically once this flight lands or its scheduled arrival time passes."
                    : "Only confirmed, completed bookings are eligible for passenger reviews."}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Sticky Right Rail: Fare Summary + Payment Details + Actions */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
              <h2 className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
                Pricing &amp; Receipt
              </h2>
            </div>

            <div className="space-y-5 p-6">
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#506573]">
                  <dt>Unit Price Snapshot</dt>
                  <dd className="font-medium tabular-nums text-[#1E2C35]">
                    {formatCurrency(booking.unit_price)}
                  </dd>
                </div>
                <div className="flex justify-between text-[#506573]">
                  <dt>Seats Reserved</dt>
                  <dd className="font-semibold text-[#1E2C35]">{booking.seats}</dd>
                </div>
                <div className="flex justify-between text-[#506573]">
                  <dt>Taxes &amp; Service Fees</dt>
                  <dd className="font-medium text-emerald-700">Included</dd>
                </div>
                <div className="flex items-baseline justify-between border-t border-dashed border-[#D5E0E6] pt-3.5">
                  <dt className="text-sm font-semibold text-[#1E2C35]">
                    Total Amount
                  </dt>
                  <dd className="font-serif-display text-3xl font-semibold tabular-nums text-[#1E2C35]">
                    {formatCurrency(booking.total_amount)}
                  </dd>
                </div>
              </dl>

              <div className="border-t border-[#E6EDF1] pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  Payment Transaction
                </p>
                {booking.payment ? (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E2C35]">
                        <Receipt className="h-3.5 w-3.5 text-[#5C7A8C]" />
                        {checkoutDraft?.maskedPaymentLabel ||
                          booking.payment.payment_method}
                      </span>
                      <PaymentStatusBadge status={booking.payment.payment_status} />
                    </div>
                    <p className="font-mono text-[11px] text-[#5E717D]">
                      TXN: {booking.payment.transaction_reference}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-[#6E808C]">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Simulated gateway ledger entry
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5 text-xs text-[#6E808C]">
                    No payment transaction recorded yet.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="print:hidden space-y-2.5 rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Manage Reservation
            </p>

            {booking.booking_status === "CONFIRMED" && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="font-semibold">Booking Confirmed</p>
            <p className="mt-0.5 text-xs text-emerald-800">
              Your booking is confirmed. A confirmation email will be sent to your registered email address ({booking.user_email}).
            </p>
          </div>
        </div>
      )}

      {booking.booking_status === "PENDING_PAYMENT" && (
              <Link
                to={`/bookings/${booking.id}/payment`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#334856] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#273843]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Continue to Payment
              </Link>
            )}

            {booking.booking_status === "CONFIRMED" && (
              <Link
                to={`/bookings/${booking.id}/confirmation`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#334856] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#273843]"
              >
                <Receipt className="h-3.5 w-3.5" />
                View E-Ticket Confirmation
              </Link>
            )}

            <Link
              to={`/flights/${booking.flight.id}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              <Radio className="h-3.5 w-3.5 text-[#5C7A8C]" />
              View Flight &amp; Live Status
            </Link>

            {booking.can_cancel && (
              <Button
                variant="danger"
                className="w-full rounded-full"
                onClick={() => setConfirmCancelOpen(true)}
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Booking
              </Button>
            )}

            {booking.booking_status === "CONFIRMED" && !booking.can_cancel && (
              <p className="pt-1 text-center text-[11px] text-[#6E808C]">
                Confirmed bookings cannot be cancelled after flight departure.
              </p>
            )}
          </section>
        </aside>
      </div>

      <CancelBookingModal
        booking={confirmCancelOpen ? booking : null}
        isCancelling={cancelMutation.isPending}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={handleConfirmCancel}
      />

      <ReviewSubmissionModal
        booking={reviewModalOpen ? booking : null}
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
      />
    </div>
  );
}
