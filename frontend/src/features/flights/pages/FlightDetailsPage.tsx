import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Plane,
  RefreshCcw,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import {
  formatCurrency,
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import { FlightStatusBadge } from "../components/FlightStatusBadge";
import { FlightStatusPanel } from "../components/FlightStatusPanel";
import { useFlightDetail, useFlightStatus } from "../hooks/useFlights";
import { FlightReviewsSection } from "@/features/reviews/components/FlightReviewsSection";

export function FlightDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: flight, isLoading, isError } = useFlightDetail(id, true);
  const { data: statusData } = useFlightStatus(id);

  if (isLoading) {
    return <LoadingScreen message="Loading flight details..." />;
  }

  if (isError || !flight) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Flight not found</h1>
            <p className="mt-1 text-sm">
              The requested flight could not be retrieved or no longer exists.
            </p>
          </div>
        </div>
        <Link
          to="/flights"
          className="inline-flex items-center gap-2 rounded-full border border-[#A9C2D1] bg-[#DCE8EF] px-4 py-2 text-xs font-semibold text-[#2B4250] transition hover:bg-[#4A6B7E] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const effectiveStatus = statusData?.normalized_status ?? flight.flight_status;
  const departureDelayMinutes = statusData?.departure_delay_minutes ?? null;
  const updatedDepartureIso =
    statusData?.estimated_departure ??
    (departureDelayMinutes && departureDelayMinutes > 0
      ? new Date(
        new Date(flight.departure_time).getTime() +
        departureDelayMinutes * 60_000,
      ).toISOString()
      : null);

  const isBookable =
    flight.available_seats > 0 &&
    !["CANCELLED", "DEPARTED", "LANDED"].includes(flight.flight_status) &&
    !["CANCELLED", "DEPARTED", "LANDED"].includes(effectiveStatus) &&
    new Date(flight.departure_time).getTime() > Date.now();

  const availabilityPct =
    flight.total_seats > 0
      ? Math.round((flight.available_seats / flight.total_seats) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      {/* Top Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/flights"
          className="inline-flex items-center gap-2 rounded-full border border-[#B7CCD8] bg-[#DCE8EF]/90 px-4 py-2 text-xs font-semibold text-[#2B4250] transition hover:bg-[#4A6B7E] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Flight Search
        </Link>

        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4A6B7E]">
          Flight Itinerary & Live Status
        </span>
      </div>

      {effectiveStatus === "DELAYED" && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Flight Delayed
                {departureDelayMinutes && departureDelayMinutes > 0
                  ? ` (+${departureDelayMinutes} minutes)`
                  : ""}
              </p>
              <p className="mt-0.5 text-xs text-amber-900">
                Original departure: {formatDateTime(flight.departure_time)}
                {updatedDepartureIso
                  ? ` • Updated estimated departure: ${formatDateTime(updatedDepartureIso)}`
                  : ""}
                . Check telemetry below for ongoing gate or schedule updates.
              </p>
            </div>
          </div>
          <FlightStatusBadge status="DELAYED" />
        </div>
      )}

      {effectiveStatus === "CANCELLED" && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-rose-300 bg-rose-50/90 px-5 py-4 text-sm text-rose-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Flight Cancelled</p>
              <p className="mt-0.5 text-xs text-rose-900">
                Flight {flight.airline} {flight.flight_number} ({flight.origin_iata}{" "}
                &rarr; {flight.destination_iata}) has been cancelled. If you hold
                a confirmed booking, please check your booking details and contact{" "}
                {flight.airline} directly for assistance.
              </p>
            </div>
          </div>
          <FlightStatusBadge status="CANCELLED" />
        </div>
      )}

      {/* Main Architectural Flight Overview Card */}
      <section className="overflow-hidden rounded-3xl border border-[#A9C2D1] bg-white shadow-md shadow-[#4A6B7E]/12">
        {/* Glacier-Mist Sky Header Banner */}
        <div className="relative isolate border-b border-[#8AA9BC]/50 px-6 py-7 text-white sm:px-8 sm:py-9">
          <img
            src="/images/hero-mist.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover object-right opacity-40"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(108deg, rgba(61,92,111,0.94) 0%, rgba(97,134,156,0.88) 54%, rgba(132,165,185,0.74) 100%)",
            }}
          />

          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wider text-white backdrop-blur-md">
                  <Plane className="h-3.5 w-3.5" />
                  {flight.flight_number}
                </span>
                <FlightStatusBadge status={flight.flight_status} />
                <FlightStatusBadge status={effectiveStatus} />
                {flight.flight_iata && (
                  <span className="rounded-full border border-white/30 bg-white/10 px-3 py-0.5 font-mono text-[11px] text-[#E4EFF5]">
                    IATA {flight.flight_iata}
                  </span>
                )}
              </div>

              <h1 className="font-serif-display text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                {flight.airline}
                {flight.airline_iata ? ` (${flight.airline_iata})` : ""}
              </h1>

              <p className="text-sm text-[#E4EFF5]">
                {flight.origin_iata} → {flight.destination_iata} •{" "}
                {formatDateShort(flight.departure_time)}
              </p>
            </div>

            <div className="rounded-2xl border border-white/45 bg-white/18 px-5 py-3.5 text-left backdrop-blur-md sm:text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E4EFF5]">
                Ticket Fare
              </p>
              <p className="font-serif-display text-4xl font-semibold leading-tight text-white">
                {formatCurrency(flight.ticket_price)}
              </p>
              <p className="mt-0.5 text-xs text-[#E4EFF5]">per traveler</p>
            </div>
          </div>
        </div>

        {/* Route Timeline */}
        <div className="grid gap-5 p-4 sm:grid-cols-3 sm:items-center sm:gap-6 sm:p-8">
          <div className="min-w-0 rounded-2xl border border-[#C6D8E3] bg-[#F3F8FB] p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#4A6B7E]">
              Departure
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#1E2C35]">
              {formatTimeShort(flight.departure_time)}
            </p>
            <p className="mt-1 text-lg font-semibold text-[#334856]">
              {flight.origin_iata}
            </p>
            <p className="text-xs font-medium text-[#506573]">{flight.origin}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5C7A8C]">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(flight.departure_time)}
            </p>
          </div>

          <div className="flex flex-col items-center py-2 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B7CCD8] bg-[#DCE8EF] px-3.5 py-1 text-xs font-semibold text-[#2F4756]">
              <Clock className="h-3.5 w-3.5 text-[#4A6B7E]" />
              {formatFlightDuration(flight.duration_minutes)}
            </span>
            <div className="my-3.5 flex w-full max-w-[200px] items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#8AA7B8]" />
              <span className="h-px flex-1 border-t border-dashed border-[#8AA7B8]" />
              <Plane className="h-4 w-4 text-[#4A6B7E]" />
              <span className="h-px flex-1 border-t border-dashed border-[#8AA7B8]" />
              <span className="h-2 w-2 rounded-full bg-[#4A6B7E]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Direct Commercial Flight
            </span>
          </div>

          <div className="min-w-0 rounded-2xl border border-[#C6D8E3] bg-[#F3F8FB] p-4 sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#4A6B7E]">
              Arrival
            </p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-[#1E2C35]">
              {formatTimeShort(flight.arrival_time)}
            </p>
            <p className="mt-1 text-lg font-semibold text-[#334856]">
              {flight.destination_iata}
            </p>
            <p className="text-xs font-medium text-[#506573]">
              {flight.destination}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5C7A8C] sm:justify-end">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateTime(flight.arrival_time)}
            </p>
          </div>
        </div>

        {/* 4-Column Metric Strip */}
        <div className="grid gap-4 border-t border-[#D3E2EB] bg-[#E8F0F5]/75 px-6 py-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div className="rounded-xl border border-[#C6D8E3] bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Available Seats
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-semibold text-[#1E2C35]">
              <Users className="h-4 w-4 text-[#4A6B7E]" />
              {flight.available_seats} / {flight.total_seats}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE8EF]">
              <div
                className="h-full rounded-full bg-[#4A6B7E]"
                style={{ width: `${Math.min(100, Math.max(0, availabilityPct))}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#C6D8E3] bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Schedule Status
            </p>
            <div className="mt-2">
              <FlightStatusBadge status={flight.flight_status} />
            </div>
          </div>

          <div className="rounded-xl border border-[#C6D8E3] bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Flight Duration
            </p>
            <p className="mt-1 text-lg font-semibold text-[#1E2C35]">
              {formatFlightDuration(flight.duration_minutes)}
            </p>
          </div>

          <div className="rounded-xl border border-[#C6D8E3] bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Cabin Service
            </p>
            <p className="mt-1 text-lg font-semibold text-[#1E2C35]">
              Standard Class
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Lower Section: Live Telemetry + Guidance | Sticky Reservation Card */}
      <div className="grid gap-7 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-7 lg:col-span-8">
          <FlightStatusPanel flightId={flight.id} />

          {/* Passenger & Fare Policies */}
          <section className="overflow-hidden rounded-2xl border border-[#B7CCD8] bg-white shadow-xs">
            <div className="border-b border-[#C6D8E3] bg-gradient-to-r from-[#DCE8EF] to-[#EFF5F8] px-6 py-4">
              <h2 className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
                Reservation & Travel Notes
              </h2>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-[#D3E2EB] bg-[#F5F9FB] p-4">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B7E]" />
                <div>
                  <p className="text-xs font-semibold text-[#1E2C35]">
                    Atomic Seat Reservation
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#506573]">
                    Seats are locked exclusively at booking creation so concurrent travelers cannot overbook the same seats.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#D3E2EB] bg-[#F5F9FB] p-4">
                <RefreshCcw className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B7E]" />
                <div>
                  <p className="text-xs font-semibold text-[#1E2C35]">
                    Pre-Departure Cancellation
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#506573]">
                    Confirmed bookings remain eligible for cancellation prior to scheduled departure inside My Trips, restoring seats immediately.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#D3E2EB] bg-[#F5F9FB] p-4">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B7E]" />
                <div>
                  <p className="text-xs font-semibold text-[#1E2C35]">
                    Simulated Payment Checkout
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#506573]">
                    Final fare totals are computed on the server and confirmed via simulated payment methods—no external card charge is made.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-[#D3E2EB] bg-[#F5F9FB] p-4">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B7E]" />
                <div>
                  <p className="text-xs font-semibold text-[#1E2C35]">
                    Airport Check-In Guidance
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#506573]">
                    Arrive 2–3 hours prior to departure and monitor gate or terminal updates above as your departure window opens.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <FlightReviewsSection
            flightId={flight.id}
            flightNumber={flight.flight_number}
          />
        </div>

        {/* Right Sticky Booking Action Sidebar */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-4">
          {isBookable ? (
            <div className="overflow-hidden rounded-3xl border border-[#6F90A4] bg-gradient-to-br from-[#6D90A4] via-[#56788C] to-[#3E5C6E] p-6 text-white shadow-xl shadow-[#385364]/20">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DCEBF2]">
                Reservation Summary
              </p>
              <h2 className="font-serif-display mt-1.5 text-3xl font-semibold text-white">
                Reserve {flight.flight_number}
              </h2>
              <p className="mt-1 text-xs text-[#E4EFF5]">
                {flight.origin_iata} → {flight.destination_iata} •{" "}
                {formatDateShort(flight.departure_time)}
              </p>

              <div className="mt-5 space-y-2.5 rounded-2xl border border-white/25 bg-white/12 p-4 text-xs backdrop-blur-md">
                <div className="flex justify-between">
                  <span className="text-[#DCEBF2]">Base Fare (1 traveler)</span>
                  <span className="font-semibold text-white">
                    {formatCurrency(flight.ticket_price)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#DCEBF2]">Taxes & Charges</span>
                  <span className="font-medium text-white">Included</span>
                </div>
                <div className="flex justify-between border-t border-white/20 pt-2.5">
                  <span className="text-[#DCEBF2]">Open Capacity</span>
                  <span className="font-semibold text-white">
                    {flight.available_seats} seat(s)
                  </span>
                </div>
              </div>

              <ul className="mt-5 space-y-2 text-xs text-[#E5F0F6]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
                  Instant booking reference generation
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
                  Server-verified fare & seat lock
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
                  Manage anytime under My Trips
                </li>
              </ul>

              <Link
                to={`/flights/${flight.id}/book`}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#1E2C35] shadow-sm transition hover:bg-[#DCE8EF]"
              >
                <Ticket className="h-4 w-4 text-[#4A6B7E]" />
                Book This Flight
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="rounded-3xl border border-[#B7CCD8] bg-gradient-to-b from-[#DCE8EF] to-white p-6 shadow-xs">
              <span className="inline-flex rounded-full bg-[#C3D8E4] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#2F4756]">
                Booking Closed
              </span>
              <h2 className="font-serif-display mt-3 text-2xl font-semibold text-[#1E2C35]">
                Unavailable for Reservation
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#506573]">
                This flight is currently unavailable for booking (
                {flight.available_seats === 0
                  ? "sold out"
                  : flight.flight_status.toLowerCase()}
                ). Live flight telemetry remains available on the left.
              </p>
              <Link
                to={`/flights?origin=${flight.origin_iata}&destination=${flight.destination_iata}`}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4A6B7E] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#365161]"
              >
                Find Another Departure
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
