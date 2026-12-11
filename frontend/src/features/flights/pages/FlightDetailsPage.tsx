import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Plane,
  Ticket,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Card } from "@/components/ui/Card";
import {
  formatCurrency,
  formatDateTime,
  formatFlightDuration,
} from "@/utils/formatters";
import { FlightStatusBadge } from "../components/FlightStatusBadge";
import { FlightStatusPanel } from "../components/FlightStatusPanel";
import { useFlightDetail } from "../hooks/useFlights";

export function FlightDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: flight, isLoading, isError } = useFlightDetail(id);

  if (isLoading) {
    return <LoadingScreen message="Loading flight details..." />;
  }

  if (isError || !flight) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Flight not found</h1>
            <p className="mt-1 text-sm">
              The requested flight could not be retrieved or no longer exists.
            </p>
          </div>
        </Card>
        <Link
          to="/flights"
          className="inline-flex items-center gap-2 text-sm font-medium text-sky-600 hover:text-sky-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Flight Search
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/flights"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Flight Search
      </Link>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1 text-sm font-semibold text-sky-700">
                <Plane className="h-4 w-4" />
                {flight.flight_number}
              </span>
              <FlightStatusBadge status={flight.flight_status} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {flight.airline}
              {flight.airline_iata ? ` (${flight.airline_iata})` : ""}
            </h1>
            {flight.flight_iata && (
              <p className="text-xs text-slate-500">
                Flight IATA: <span className="font-mono">{flight.flight_iata}</span>
              </p>
            )}
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Ticket Price
            </p>
            <p className="text-3xl font-bold text-slate-900">
              {formatCurrency(flight.ticket_price)}
            </p>
            <p className="mt-1 text-xs text-slate-500">per passenger</p>
          </div>
        </div>

        <div className="grid gap-6 py-6 sm:grid-cols-3 sm:items-center">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Departure
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {flight.origin_iata}
            </p>
            <p className="text-sm font-medium text-slate-800">{flight.origin}</p>
            <p className="inline-flex items-center gap-1.5 pt-1 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTime(flight.departure_time)}
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              <Clock className="h-3.5 w-3.5" />
              {formatFlightDuration(flight.duration_minutes)}
            </span>
            <div className="my-3 flex w-full max-w-[180px] items-center gap-2">
              <span className="h-px flex-1 bg-slate-300" />
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </div>
            <span className="text-xs text-slate-500">Non-stop flight</span>
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Arrival
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {flight.destination_iata}
            </p>
            <p className="text-sm font-medium text-slate-800">
              {flight.destination}
            </p>
            <p className="inline-flex items-center gap-1.5 pt-1 text-xs text-slate-600">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatDateTime(flight.arrival_time)}
            </p>
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Available Seats
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold text-slate-900">
              <Users className="h-4 w-4 text-sky-600" />
              {flight.available_seats} / {flight.total_seats}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Schedule Status
            </p>
            <div className="mt-1.5">
              <FlightStatusBadge status={flight.flight_status} />
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase text-slate-500">
              Duration
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {formatFlightDuration(flight.duration_minutes)}
            </p>
          </div>
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4 border-sky-200 bg-sky-50/60 p-5">
        {flight.available_seats > 0 &&
        !["CANCELLED", "DEPARTED", "LANDED"].includes(flight.flight_status) &&
        new Date(flight.departure_time).getTime() > Date.now() ? (
          <>
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900">
                Ready to reserve seats on {flight.flight_number}?
              </p>
              <p className="text-xs text-slate-600">
                {flight.available_seats} seat(s) available at{" "}
                {formatCurrency(flight.ticket_price)} per passenger.
              </p>
            </div>
            <Link
              to={`/flights/${flight.id}/book`}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700"
            >
              <Ticket className="h-4 w-4" />
              Book This Flight
            </Link>
          </>
        ) : (
          <p className="text-sm font-medium text-slate-700">
            This flight is currently unavailable for booking (
            {flight.available_seats === 0
              ? "sold out"
              : flight.flight_status.toLowerCase()}
            ).
          </p>
        )}
      </Card>

      <FlightStatusPanel flightId={flight.id} />
    </div>
  );
}

