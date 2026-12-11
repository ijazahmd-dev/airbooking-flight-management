import {
  AlertCircle,
  AlertTriangle,
  Clock,
  Plane,
  Radio,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDateTime } from "@/utils/formatters";
import { useFlightStatus } from "../hooks/useFlights";
import type { FlightStatusDataSource } from "../types/flight.types";
import { FlightStatusBadge } from "./FlightStatusBadge";

const SOURCE_BADGE_STYLES: Record<FlightStatusDataSource, string> = {
  LIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CACHED: "bg-sky-50 text-sky-700 border-sky-200",
  DEMO: "bg-slate-100 text-slate-700 border-slate-300",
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
      <Card className="animate-pulse p-6">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="h-24 rounded-xl bg-slate-100" />
          <div className="h-24 rounded-xl bg-slate-100" />
        </div>
      </Card>
    );
  }

  if (isError || !statusData) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4 border-rose-200 bg-rose-50/60 p-5 text-rose-700">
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
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Radio className="h-4 w-4 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">
              Flight Status Tracking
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
          <p className="text-xs text-slate-500">
            Last updated: {formatDateTime(statusData.last_updated)}
            {statusData.aircraft_icao ? ` • Aircraft: ${statusData.aircraft_icao}` : ""}
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          isLoading={isManualRefreshing || isFetching}
          onClick={() => void refreshNow()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </Button>
      </div>

      {statusData.is_stale && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Live provider refresh failed; displaying previously cached AirLabs telemetry.
          </span>
        </div>
      )}

      {statusData.data_source === "DEMO" && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <Plane className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>
            Displaying locally stored schedule data (external AirLabs tracking unavailable or unconfigured for this flight).
          </span>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Departure ({statusData.origin_iata})
            </span>
            {statusData.departure_delay_minutes !== null &&
              statusData.departure_delay_minutes > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  <Clock className="h-3 w-3" />+{statusData.departure_delay_minutes}m delay
                </span>
              )}
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Scheduled</dt>
              <dd className="font-medium text-slate-900">
                {formatDateTime(statusData.scheduled_departure)}
              </dd>
            </div>
            {statusData.estimated_departure && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Estimated</dt>
                <dd className="font-medium text-sky-700">
                  {formatDateTime(statusData.estimated_departure)}
                </dd>
              </div>
            )}
            {statusData.actual_departure && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Actual</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatDateTime(statusData.actual_departure)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5">
              <dt className="text-slate-500">Terminal / Gate</dt>
              <dd className="font-medium text-slate-800">
                {statusData.departure_terminal || "—"} / {statusData.departure_gate || "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Arrival ({statusData.destination_iata})
            </span>
            {statusData.arrival_delay_minutes !== null &&
              statusData.arrival_delay_minutes > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  <Clock className="h-3 w-3" />+{statusData.arrival_delay_minutes}m delay
                </span>
              )}
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Scheduled</dt>
              <dd className="font-medium text-slate-900">
                {formatDateTime(statusData.scheduled_arrival)}
              </dd>
            </div>
            {statusData.estimated_arrival && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Estimated</dt>
                <dd className="font-medium text-sky-700">
                  {formatDateTime(statusData.estimated_arrival)}
                </dd>
              </div>
            )}
            {statusData.actual_arrival && (
              <div className="flex justify-between">
                <dt className="text-slate-500">Actual</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatDateTime(statusData.actual_arrival)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-1.5">
              <dt className="text-slate-500">Terminal / Gate</dt>
              <dd className="font-medium text-slate-800">
                {statusData.arrival_terminal || "—"} / {statusData.arrival_gate || "—"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Card>
  );
}

