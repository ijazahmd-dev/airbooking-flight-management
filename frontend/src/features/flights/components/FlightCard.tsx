import { ArrowRight, Clock, Plane, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { Card } from "@/components/ui/Card";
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
    <Card className="p-5 transition-shadow hover:shadow-md sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3 lg:flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
              <Plane className="h-3.5 w-3.5" />
              {flight.flight_number}
            </span>
            <span className="text-sm font-semibold text-slate-900">
              {flight.airline}
            </span>
            {flight.airline_iata && (
              <span className="text-xs text-slate-500">
                ({flight.airline_iata})
              </span>
            )}
            <FlightStatusBadge status={flight.flight_status} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-center">
            <div>
              <p className="text-xl font-bold text-slate-900">
                {formatTimeShort(flight.departure_time)}
              </p>
              <p className="text-sm font-semibold text-slate-800">
                {flight.origin_iata}
              </p>
              <p className="truncate text-xs text-slate-500" title={flight.origin}>
                {flight.origin}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {formatDateShort(flight.departure_time)}
              </p>
            </div>

            <div className="flex flex-col items-start sm:items-center">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                <span>{formatFlightDuration(flight.duration_minutes)}</span>
              </div>
              <div className="my-1.5 flex w-full max-w-[160px] items-center gap-2">
                <span className="h-px flex-1 bg-slate-300" />
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <span className="text-xs text-slate-400">Direct</span>
            </div>

            <div className="sm:text-right">
              <p className="text-xl font-bold text-slate-900">
                {formatTimeShort(flight.arrival_time)}
              </p>
              <p className="text-sm font-semibold text-slate-800">
                {flight.destination_iata}
              </p>
              <p
                className="truncate text-xs text-slate-500"
                title={flight.destination}
              >
                {flight.destination}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {formatDateShort(flight.arrival_time)}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 lg:w-56 lg:flex-col lg:items-end lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="lg:text-right">
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(flight.ticket_price)}
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-600">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {flight.available_seats} of {flight.total_seats} seats left
            </p>
          </div>

          <Link
            to={`/flights/${flight.id}`}
            className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
          >
            View Details
          </Link>
        </div>
      </div>
    </Card>
  );
}

