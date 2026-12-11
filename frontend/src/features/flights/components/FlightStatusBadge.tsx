import type { FlightStatus } from "../types/flight.types";

const STATUS_STYLES: Record<FlightStatus, string> = {
  SCHEDULED: "bg-slate-100 text-slate-700 border-slate-200",
  ON_TIME: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DELAYED: "bg-amber-50 text-amber-700 border-amber-200",
  BOARDING: "bg-sky-50 text-sky-700 border-sky-200",
  DEPARTED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  LANDED: "bg-teal-50 text-teal-700 border-teal-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
};

const STATUS_LABELS: Record<FlightStatus, string> = {
  SCHEDULED: "Scheduled",
  ON_TIME: "On Time",
  DELAYED: "Delayed",
  BOARDING: "Boarding",
  DEPARTED: "Departed",
  LANDED: "Landed",
  CANCELLED: "Cancelled",
};

export function FlightStatusBadge({ status }: { status: FlightStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

