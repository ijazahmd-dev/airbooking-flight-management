import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Plane,
  Printer,
  Radio,
  Receipt,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import { BookingStepIndicator } from "../components/BookingStepIndicator";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "../components/BookingStatusBadge";
import { useBookingDetail } from "../hooks/useBookings";
import { loadBookingCheckoutDraft } from "../utils/bookingCheckoutSession";

export function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: booking, isLoading, isError } = useBookingDetail(id);

  if (isLoading) {
    return <LoadingScreen message="Loading booking confirmation..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              We could not locate this booking confirmation.
            </p>
          </div>
        </div>
        <Link
          to="/flights"
          className="inline-flex items-center rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#273843]"
        >
          Search Flights
        </Link>
      </div>
    );
  }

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
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="print:hidden">
        <BookingStepIndicator currentStep={3} />
      </div>

      {/* Electronic Boarding Pass & Payment Receipt */}
      <section className="overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-5 sm:px-8 sm:py-6">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                booking.booking_status === "CONFIRMED"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                Electronic Ticket &amp; Receipt
              </span>
              <h1 className="font-serif-display text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
                {booking.booking_status === "CONFIRMED"
                  ? "Booking Confirmed"
                  : "Booking Summary"}
              </h1>
              <p className="mt-1 text-sm text-[#506573]">
                Booking Reference (PNR):{" "}
                <span className="font-mono font-bold text-[#1E2C35]">
                  {booking.booking_reference}
                </span>{" "}
                &bull; Issued {formatDateTime(booking.updated_at)}
              </p>
              {booking.booking_status === "CONFIRMED" && (
                <p className="mt-1.5 text-xs text-[#465B68]">
                  Your booking is confirmed. A confirmation email will be sent to your registered email address (<span className="break-all">{booking.user_email}</span>).
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <BookingStatusBadge status={booking.booking_status} />
            <button
              type="button"
              onClick={() => window.print()}
              className="print:hidden inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3.5 py-1.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              <Printer className="h-3.5 w-3.5 text-[#5C7A8C]" />
              Print E-Ticket
            </button>
          </div>
        </div>

        {/* Boarding Pass Route Band */}
        <div className="border-b border-[#E6EDF1] p-4 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D5E0E6] bg-[#F8FAFB] text-xs font-bold tracking-wider text-[#334856]">
                {booking.flight.airline_iata || "AB"}
              </div>
              <span className="text-sm font-semibold text-[#1E2C35]">
                {booking.flight.airline}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-[#F8FAFB] px-2.5 py-0.5 text-xs font-semibold text-[#334856]">
                <Plane className="h-3 w-3 text-[#5C7A8C]" />
                {booking.flight.flight_number}
              </span>
            </div>
            <FlightStatusBadge status={booking.flight.flight_status} />
          </div>

          <div className="mt-5 grid gap-5 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:grid-cols-3 sm:items-center sm:p-5">
            <div className="min-w-0">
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
              <div className="my-2.5 flex w-full max-w-[160px] items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
                <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                <Plane className="h-3.5 w-3.5 text-[#334856]" />
                <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
              </div>
              <span className="text-[10px] uppercase tracking-wider text-[#6E808C]">
                {formatDateShort(booking.flight.departure_time)} &bull; Direct
              </span>
            </div>

            <div className="min-w-0 sm:text-right">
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

          <p className="mt-3 text-xs text-[#6E808C]">
            Check-in opens 24 hours prior to scheduled departure. Present your booking reference and valid government-issued photo ID at the airport counter.
          </p>
        </div>

        {/* Perforated Ticket Divider Aesthetic */}
        <div className="relative border-b border-dashed border-[#D5E0E6]">
          <span
            aria-hidden="true"
            className="absolute -left-3 -top-3 h-6 w-6 rounded-full border border-[#D5E0E6] bg-[#F6F8F9]"
          />
          <span
            aria-hidden="true"
            className="absolute -right-3 -top-3 h-6 w-6 rounded-full border border-[#D5E0E6] bg-[#F6F8F9]"
          />
        </div>

        {/* Traveler Roster & Verified Payment Receipt */}
        <div className="grid gap-6 border-b border-[#E6EDF1] p-4 sm:grid-cols-2 sm:p-8">
          <div className="min-w-0 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Traveler Manifest &amp; Cabin
            </p>
            <div className="space-y-3 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#E6EDF1] pb-2.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E2C35]">
                  <Users className="h-3.5 w-3.5 text-[#5C7A8C]" />
                  {booking.seats} {booking.seats === 1 ? "Seat" : "Seats"} Reserved
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#4D616E] ring-1 ring-[#D5E0E6]">
                  {seatPreferenceText}
                </span>
              </div>

              <ul className="space-y-1.5 text-[#334856]">
                {passengerList.map((name, idx) => (
                  <li
                    key={`${name}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-1.5"
                  >
                    <span className="font-medium text-[#1E2C35]">
                      {idx + 1}. {name}
                    </span>
                    <span className="text-[11px] text-[#6E808C]">
                      7 kg Cabin + 23 kg Bag
                    </span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-[#E6EDF1] pt-2.5 text-[11px] text-[#6E808C]">
                <p className="break-all">Account Email: {booking.user_email}</p>
                {checkoutDraft?.contactPhone && (
                  <p className="mt-0.5">
                    SMS Contact: {checkoutDraft.contactPhone}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Fare &amp; Payment Receipt
            </p>
            <dl className="space-y-2 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#506573]">Seats Reserved</dt>
                <dd className="font-semibold text-[#1E2C35]">{booking.seats}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#506573]">Unit Price Snapshot</dt>
                <dd className="font-medium tabular-nums text-[#1E2C35]">
                  {formatCurrency(booking.unit_price)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#506573]">Taxes &amp; Service Fees</dt>
                <dd className="font-medium text-emerald-700">Included</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-dashed border-[#D5E0E6] pt-2.5">
                <dt className="font-semibold text-[#1E2C35]">Total Paid</dt>
                <dd className="font-serif-display text-2xl font-semibold tabular-nums text-[#1E2C35]">
                  {formatCurrency(booking.total_amount)}
                </dd>
              </div>
            </dl>

            {booking.payment && (
              <div className="rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#334856]">
                    <Receipt className="h-3.5 w-3.5 text-[#5C7A8C]" />
                    {checkoutDraft?.maskedPaymentLabel ||
                      booking.payment.payment_method}
                  </span>
                  <PaymentStatusBadge status={booking.payment.payment_status} />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#5E717D]">
                  TXN: {booking.payment.transaction_reference}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6E808C]">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Settled via AirBooking Sandbox Gateway
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Action Bar */}
        <div className="print:hidden flex flex-col gap-3 bg-[#FAFBFB] px-4 py-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-8">
          <div className="flex flex-wrap gap-2.5">
            {booking.booking_status === "PENDING_PAYMENT" ? (
              <Link
                to={`/bookings/${booking.id}/payment`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#273843]"
              >
                Complete Payment
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Link
                to={`/flights/${booking.flight.id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#273843]"
              >
                <Radio className="h-3.5 w-3.5" />
                Track Live Status
              </Link>
            )}
            <Link
              to="/my-trips"
              className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#334856] hover:bg-[#EEF2F4]"
            >
              View My Trips
            </Link>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/flights"
              className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#506573] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
            >
              Search More Flights
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-4 py-2.5 text-xs font-medium text-[#506573] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
