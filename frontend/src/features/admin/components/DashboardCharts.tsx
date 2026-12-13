import { BarChart3, MapPin } from "lucide-react";

import { formatCurrency } from "@/utils/formatters";
import type {
  BookingTrendPoint,
  StatusDistributionItem,
  TopRouteItem,
} from "../types/dashboard.types";

const DISTRIBUTION_COLORS: Record<string, string> = {
  CONFIRMED: "bg-emerald-600",
  SUCCESS: "bg-emerald-600",
  ON_TIME: "bg-emerald-600",
  PENDING_PAYMENT: "bg-amber-500",
  PENDING: "bg-amber-500",
  DELAYED: "bg-amber-500",
  SCHEDULED: "bg-[#5C7A8C]",
  BOARDING: "bg-[#334856]",
  DEPARTED: "bg-indigo-600",
  LANDED: "bg-teal-600",
  FAILED: "bg-rose-600",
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
    <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-[#1E2C35]">
            Booking Trends (Last {days} Days)
          </h2>
          <p className="mt-0.5 text-xs text-[#5E717D]">
            Daily total reservations vs. confirmed bookings
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#506573]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#B7CCD8]" />
            Total
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#334856]" />
            Confirmed
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {totalBookingsInWindow === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-[#1E2C35]">
              No bookings recorded in the last {days} days
            </p>
            <p className="text-xs text-[#6E808C]">
              Trend bars populate automatically as reservations are placed.
            </p>
          </div>
        ) : (
          <div className="flex h-48 items-end gap-1.5 overflow-x-auto border-b border-dashed border-[#E6EDF1] pb-2 pt-4">
            {trends.map((point) => {
              const totalHeightPct = Math.round(
                (point.bookings / maxBookings) * 100,
              );
              const confirmedHeightPct =
                point.bookings > 0
                  ? Math.round((point.confirmed / point.bookings) * 100)
                  : 0;
              const shortDate = point.date.slice(5);

              return (
                <div
                  key={point.date}
                  className="group relative flex h-full min-w-[22px] flex-1 flex-col items-center justify-end"
                  title={`${point.date}: ${point.bookings} total, ${point.confirmed} confirmed (${formatCurrency(point.simulated_revenue)})`}
                >
                  <div className="flex w-full max-w-[26px] flex-1 items-end">
                    <div
                      style={{
                        height: `${Math.max(point.bookings > 0 ? 8 : 3, totalHeightPct)}%`,
                      }}
                      className={`relative w-full overflow-hidden rounded-t-md transition-all ${
                        point.bookings > 0 ? "bg-[#B7CCD8]" : "bg-[#EEF2F4]"
                      }`}
                    >
                      {point.confirmed > 0 && (
                        <div
                          style={{ height: `${confirmedHeightPct}%` }}
                          className="absolute inset-x-0 bottom-0 rounded-t-sm bg-[#334856]"
                        />
                      )}
                    </div>
                  </div>
                  <span className="mt-2 text-[10px] tabular-nums text-[#6E808C]">
                    {trends.length <= 14 || Number(point.date.slice(8)) % 3 === 0
                      ? shortDate
                      : ""}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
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
    <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
      <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-[#1E2C35]">{title}</h2>
        <p className="mt-0.5 text-xs text-[#5E717D]">{subtitle}</p>
      </div>

      <div className="p-4 sm:p-6">
        {total === 0 ? (
          <p className="py-8 text-center text-xs text-[#6E808C]">
            No records available yet.
          </p>
        ) : (
          <div className="space-y-3.5">
            {items.map((item) => {
              const pct =
                total > 0 ? Math.round((item.count / total) * 100) : 0;
              const barColor =
                DISTRIBUTION_COLORS[item.status] || "bg-[#5C7A8C]";
              return (
                <div key={item.status} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-medium text-[#334856]">
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums text-[#1E2C35]">
                      {item.count}{" "}
                      <span className="font-normal text-[#6E808C]">
                        ({pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2F4]">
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
      </div>
    </section>
  );
}

export function TopRoutesCard({ routes }: { routes: TopRouteItem[] }) {
  const maxCount = Math.max(1, ...routes.map((r) => r.bookings_count));

  return (
    <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
      <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-[#1E2C35]">
          Top Routes by Booking Volume
        </h2>
        <p className="mt-0.5 text-xs text-[#5E717D]">
          Most booked origin &rarr; destination pairs
        </p>
      </div>

      <div className="p-4 sm:p-6">
        {routes.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <MapPin className="h-5 w-5" />
            </div>
            <p className="text-xs text-[#6E808C]">
              No route booking volume recorded yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {routes.map((item, idx) => {
              const widthPct = Math.round(
                (item.bookings_count / maxCount) * 100,
              );
              return (
                <div key={item.route} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#1E2C35]">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#EEF2F4] text-[10px] font-bold text-[#334856]">
                        0{idx + 1}
                      </span>
                      {item.route}
                    </span>
                    <span className="tabular-nums text-[#5E717D]">
                      <span className="font-semibold text-[#1E2C35]">
                        {item.bookings_count}
                      </span>{" "}
                      booking(s) &bull; {item.seats_booked} seat(s) &bull;{" "}
                      <span className="font-semibold text-emerald-700">
                        {formatCurrency(item.simulated_revenue)}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF2F4]">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#334856]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
