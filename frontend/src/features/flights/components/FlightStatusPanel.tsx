import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Plane,
  Radio,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/utils/formatters";
import { useFlightStatus } from "../hooks/useFlights";
import type { FlightStatusDataSource } from "../types/flight.types";
import { FlightStatusBadge } from "./FlightStatusBadge";

const SOURCE_BADGE_STYLES: Record<FlightStatusDataSource, string> = {
  LIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CACHED: "bg-[#DCE8EF] text-[#2F4756] border-[#A9C2D1]",
  DEMO: "bg-white/90 text-[#4B6371] border-[#C5D8E3]",
};

const SOURCE_LABELS: Record<FlightStatusDataSource, string> = {
  LIVE: "LIVE (AirLabs)",
  CACHED: "CACHED",
  DEMO: "DEMO (Local Data)",
};

export function FlightStatusPanel({ flightId }: { flightId: string }) {
  const {
    data: statusData,
    isLoading,
    isError,
    isFetching,
    isManualRefreshing,
    refreshNow,
    refetch,
  } = useFlightStatus(flightId);

  if (isLoading) {
    return (
      <div className="animate-pulse rounded-2xl border border-[#B7CCD8] bg-white p-6 shadow-xs">
        <div className="h-5 w-48 rounded bg-[#DCE8EF]" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="h-28 rounded-xl bg-[#EBF2F6]" />
          <div className="h-28 rounded-xl bg-[#EBF2F6]" />
        </div>
      </div>
    );
  }

  if (isError || !statusData) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/85 p-5 text-rose-700">
        <div className="flex items-start gap-2.5 text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Flight status unavailable</p>
            <p className="text-xs">
              Could not retrieve flight status telemetry right now.
            </p>
          </div>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#B7CCD8] bg-white shadow-xs">
      {/* Glacier-Mist Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C6D8E3] bg-gradient-to-r from-[#DCE8EF] via-[#E5EFF4] to-[#EFF5F8] px-4 py-4 sm:px-6">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#4A6B7E] text-white">
              <Radio className="h-3.5 w-3.5" />
            </span>
            <h2 className="font-serif-display text-xl font-semibold text-[#1E2C35] sm:text-2xl">
              Flight Status Telemetry
            </h2>
            <FlightStatusBadge status={statusData.normalized_status} />
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                SOURCE_BADGE_STYLES[statusData.data_source]
              }`}
            >
              {SOURCE_LABELS[statusData.data_source]}
            </span>
          </div>
          <p className="text-xs text-[#4B6371]">
            Last updated: {formatDateTime(statusData.last_updated)}
            {statusData.aircraft_icao
              ? ` • Aircraft: ${statusData.aircraft_icao}`
              : ""}
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          className="rounded-full px-4"
          isLoading={isManualRefreshing || isFetching}
          onClick={() => void refreshNow()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </Button>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        {statusData.is_stale && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Live provider refresh failed; displaying previously cached AirLabs telemetry.
            </span>
          </div>
        )}

        {statusData.data_source === "DEMO" && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#C6D8E3] bg-[#EBF2F6] p-3.5 text-xs text-[#3B5564]">
            <Plane className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B7E]" />
            <span>
              Displaying locally stored schedule data (external AirLabs live tracking is active for current operational departures).
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[#C6D8E3] bg-[#F3F8FB] p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4A6B7E]">
                Departure ({statusData.origin_iata})
              </span>
              {statusData.departure_delay_minutes !== null &&
                statusData.departure_delay_minutes > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    <Clock className="h-3 w-3" />+{statusData.departure_delay_minutes}m delay
                  </span>
                )}
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[#506573]">Scheduled</dt>
                <dd className="text-right font-semibold text-[#1E2C35]">
                  {formatDateTime(statusData.scheduled_departure)}
                </dd>
              </div>
              {statusData.estimated_departure && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[#506573]">Estimated</dt>
                  <dd className="text-right font-semibold text-[#4A6B7E]">
                    {formatDateTime(statusData.estimated_departure)}
                  </dd>
                </div>
              )}
              {statusData.actual_departure && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[#506573]">Actual</dt>
                  <dd className="text-right font-semibold text-emerald-700">
                    {formatDateTime(statusData.actual_departure)}
                  </dd>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2 border-t border-[#D3E2EB] pt-2">
                <dt className="text-[#506573]">Terminal / Gate</dt>
                <dd className="text-right font-semibold text-[#1E2C35]">
                  {statusData.departure_terminal || "—"} / {statusData.departure_gate || "—"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#C6D8E3] bg-[#F3F8FB] p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4A6B7E]">
                Arrival ({statusData.destination_iata})
              </span>
              {statusData.arrival_delay_minutes !== null &&
                statusData.arrival_delay_minutes > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    <Clock className="h-3 w-3" />+{statusData.arrival_delay_minutes}m delay
                  </span>
                )}
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[#506573]">Scheduled</dt>
                <dd className="text-right font-semibold text-[#1E2C35]">
                  {formatDateTime(statusData.scheduled_arrival)}
                </dd>
              </div>
              {statusData.estimated_arrival && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[#506573]">Estimated</dt>
                  <dd className="text-right font-semibold text-[#4A6B7E]">
                    {formatDateTime(statusData.estimated_arrival)}
                  </dd>
                </div>
              )}
              {statusData.actual_arrival && (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[#506573]">Actual</dt>
                  <dd className="text-right font-semibold text-emerald-700">
                    {formatDateTime(statusData.actual_arrival)}
                  </dd>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-2 border-t border-[#D3E2EB] pt-2">
                <dt className="text-[#506573]">Terminal / Gate</dt>
                <dd className="text-right font-semibold text-[#1E2C35]">
                  {statusData.arrival_terminal || "—"} / {statusData.arrival_gate || "—"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
