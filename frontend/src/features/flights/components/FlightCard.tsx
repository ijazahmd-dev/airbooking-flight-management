import { ArrowRight, Clock, Plane, Users } from "lucide-react";
import { Link } from "react-router-dom";

import {
  formatCurrency,
  formatDateShort,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import type { PublicFlight } from "../types/flight.types";
import { FlightStatusBadge } from "./FlightStatusBadge";

interface FlightCardProps {
  flight: PublicFlight;
}

export function FlightCard({ flight }: FlightCardProps) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white transition-all duration-200 hover:border-[#7C9BAE] hover:shadow-lg hover:shadow-[#5C7A8C]/10">
      {/* Classic Tinted Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9EFF3] bg-[#F8FAFB] px-5 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3 py-0.5 text-[11px] font-semibold tracking-wider text-[#334856]">
            <Plane className="h-3 w-3 text-[#5C7A8C]" />
            {flight.flight_number}
          </span>
          <span className="text-sm font-semibold text-[#1E2C35]">
            {flight.airline}
          </span>
          {flight.airline_iata && (
            <span className="text-xs text-[#6E808C]">
              ({flight.airline_iata})
            </span>
          )}
        </div>

        <FlightStatusBadge status={flight.flight_status} />
      </div>

      {/* Route & Fare Body */}
      <div className="flex flex-col gap-5 p-4 sm:gap-6 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-3 sm:items-center">
          <div className="min-w-0">
            <p className="text-2xl font-semibold tracking-tight text-[#1E2C35]">
              {formatTimeShort(flight.departure_time)}
            </p>
            <p className="mt-0.5 text-sm font-semibold tracking-wide text-[#334856]">
              {flight.origin_iata}
            </p>
            <p
              className="truncate text-xs text-[#5E717D]"
              title={flight.origin}
            >
              {flight.origin}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#7C9BAE]">
              {formatDateShort(flight.departure_time)}
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-center">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#5C7A8C]">
              <Clock className="h-3.5 w-3.5" />
              <span>{formatFlightDuration(flight.duration_minutes)}</span>
            </div>
            <div className="my-2 flex w-full max-w-[170px] items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
              <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
              <Plane className="h-3.5 w-3.5 text-[#334856] transition-transform duration-200 group-hover:translate-x-0.5" />
              <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
            </div>
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#6E808C]">
              Direct Route
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <p className="text-2xl font-semibold tracking-tight text-[#1E2C35]">
              {formatTimeShort(flight.arrival_time)}
            </p>
            <p className="mt-0.5 text-sm font-semibold tracking-wide text-[#334856]">
              {flight.destination_iata}
            </p>
            <p
              className="truncate text-xs text-[#5E717D]"
              title={flight.destination}
            >
              {flight.destination}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#7C9BAE]">
              {formatDateShort(flight.arrival_time)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-[#D5E0E6] pt-4 lg:w-56 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#6E808C]">
              Per Traveler
            </p>
            <p className="font-serif-display text-3xl font-semibold leading-tight text-[#1E2C35]">
              {formatCurrency(flight.ticket_price)}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#5E717D]">
              <Users className="h-3.5 w-3.5 text-[#7C9BAE]" />
              {flight.available_seats} of {flight.total_seats} seats left
            </p>
          </div>

          <Link
            to={`/flights/${flight.id}`}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium tracking-wide text-white shadow-xs transition hover:bg-[#273843] sm:w-auto"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
