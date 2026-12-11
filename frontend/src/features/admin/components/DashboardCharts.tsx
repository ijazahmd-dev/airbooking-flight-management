import { BarChart3, MapPin } from "lucide-react";

import { Card } from "@/components/ui/Card";
import { formatCurrency } from "@/utils/formatters";
import type {
  BookingTrendPoint,
  StatusDistributionItem,
  TopRouteItem,
} from "../types/dashboard.types";

const DISTRIBUTION_COLORS: Record<string, string> = {
  CONFIRMED: "bg-emerald-500",
  SUCCESS: "bg-emerald-500",
  ON_TIME: "bg-emerald-500",
  PENDING_PAYMENT: "bg-amber-500",
  PENDING: "bg-amber-500",
  DELAYED: "bg-amber-500",
  SCHEDULED: "bg-slate-400",
  BOARDING: "bg-sky-500",
  DEPARTED: "bg-indigo-500",
  LANDED: "bg-teal-500",
  FAILED: "bg-rose-500",
  CANCELLED: "bg-rose-400",
};

export function BookingTrendsChart({
  trends,
  days,
}: {
  trends: BookingTrendPoint[];
  days: number;
}) {
  const maxBookings = Math.max(1, ...trends.map((t) => t.bookings));
  const totalBookingsInWindow = trends.reduce((sum, t) => sum + t.bookings, 0);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Booking Trends (Last {days} Days)
          </h2>
          <p className="text-xs text-slate-500">
            Daily total reservations vs. confirmed bookings
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-sky-200" />
            Total
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            Confirmed
          </span>
        </div>
      </div>

      {totalBookingsInWindow === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
          <BarChart3 className="h-8 w-8 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            No bookings recorded in the last {days} days
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex h-44 items-end gap-1.5 overflow-x-auto pb-2">
            {trends.map((point) => {
              const totalHeightPct = Math.round((point.bookings / maxBookings) * 100);
              const confirmedHeightPct =
                point.bookings > 0
                  ? Math.round((point.confirmed / point.bookings) * 100)
                  : 0;
              const shortDate = point.date.slice(5);

              return (
                <div
                  key={point.date}
                  className="group relative flex min-w-[20px] flex-1 flex-col items-center justify-end h-full"
                  title={`${point.date}: ${point.bookings} total, ${point.confirmed} confirmed (${formatCurrency(point.simulated_revenue)})`}
                >
                  <div className="flex w-full max-w-[26px] flex-1 items-end">
                    <div
                      style={{ height: `${Math.max(point.bookings > 0 ? 8 : 2, totalHeightPct)}%` }}
                      className={`relative w-full overflow-hidden rounded-t-md transition-all ${
                        point.bookings > 0 ? "bg-sky-200" : "bg-slate-100"
                      }`}
                    >
                      {point.confirmed > 0 && (
                        <div
                          style={{ height: `${confirmedHeightPct}%` }}
                          className="absolute inset-x-0 bottom-0 rounded-t-sm bg-emerald-500"
                        />
                      )}
                    </div>
                  </div>
                  <span className="mt-2 text-[10px] text-slate-400">
                    {trends.length <= 14 || Number(point.date.slice(8)) % 3 === 0
                      ? shortDate
                      : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

export function StatusDistributionCard({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: StatusDistributionItem[];
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="p-6">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>

      {total === 0 ? (
        <p className="mt-6 text-center text-xs text-slate-400">
          No records available yet.
        </p>
      ) : (
        <div className="mt-5 space-y-3">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            const barColor = DISTRIBUTION_COLORS[item.status] || "bg-sky-500";
            return (
              <div key={item.status} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {item.label}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {item.count}{" "}
                    <span className="font-normal text-slate-400">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-full transition-all ${barColor}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function TopRoutesCard({ routes }: { routes: TopRouteItem[] }) {
  const maxCount = Math.max(1, ...routes.map((r) => r.bookings_count));

  return (
    <Card className="p-6">
      <h2 className="text-base font-bold text-slate-900">
        Top Routes by Booking Volume
      </h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Most booked origin &rarr; destination pairs
      </p>

      {routes.length === 0 ? (
        <div className="flex h-40 flex-col items-center justify-center gap-2 text-center">
          <MapPin className="h-7 w-7 text-slate-300" />
          <p className="text-xs text-slate-500">
            No route booking volume recorded yet.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {routes.map((item) => {
            const widthPct = Math.round((item.bookings_count / maxCount) * 100);
            return (
              <div key={item.route} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{item.route}</span>
                  <span className="text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {item.bookings_count}
                    </span>{" "}
                    booking(s) &bull; {item.seats_booked} seat(s) &bull;{" "}
                    <span className="font-medium text-emerald-700">
                      {formatCurrency(item.simulated_revenue)}
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className="h-full rounded-full bg-sky-600"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

