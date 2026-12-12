import { Lock, Plane, ShieldCheck } from "lucide-react";

import { formatCurrency, formatDateTime } from "@/utils/formatters";

interface PriceSummaryCardProps {
  flightNumber: string;
  airline: string;
  originIata: string;
  destinationIata: string;
  departureTime: string;
  seats: number;
  unitPrice: string;
  totalAmount?: string;
  isServerTotal?: boolean;
  bookingReference?: string;
  seatPreferenceLabel?: string;
}

export function PriceSummaryCard({
  flightNumber,
  airline,
  originIata,
  destinationIata,
  departureTime,
  seats,
  unitPrice,
  totalAmount,
  isServerTotal = false,
  bookingReference,
  seatPreferenceLabel,
}: PriceSummaryCardProps) {
  const numericUnit = Number.parseFloat(unitPrice) || 0;
  const computedTotal = totalAmount ?? (numericUnit * seats).toFixed(2);

  return (
    <aside className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
            Fare Summary
          </h2>
          {bookingReference && (
            <p className="mt-0.5 font-mono text-[11px] text-[#5E717D]">
              PNR {bookingReference}
            </p>
          )}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D5E0E6] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#334856]">
          <Plane className="h-3 w-3 text-[#5C7A8C]" />
          {originIata} → {destinationIata}
        </span>
      </div>

      <div className="p-6">
        <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5C7A8C]">
            {airline} &bull; {flightNumber}
          </p>
          <p className="mt-1 text-xs text-[#506573]">
            Departs {formatDateTime(departureTime)}
          </p>
        </div>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex items-center justify-between text-[#506573]">
            <dt>
              Base Fare ({formatCurrency(unitPrice)} &times; {seats})
            </dt>
            <dd className="font-medium tabular-nums text-[#1E2C35]">
              {formatCurrency(computedTotal)}
            </dd>
          </div>
          <div className="flex items-center justify-between text-[#506573]">
            <dt>Passengers / Seats</dt>
            <dd className="font-medium text-[#1E2C35]">
              {seats} {seats === 1 ? "Traveler" : "Travelers"}
            </dd>
          </div>
          {seatPreferenceLabel && (
            <div className="flex items-center justify-between text-[#506573]">
              <dt>Seating Request</dt>
              <dd className="font-medium text-[#1E2C35]">{seatPreferenceLabel}</dd>
            </div>
          )}
          <div className="flex items-center justify-between text-[#506573]">
            <dt>Taxes &amp; Airport Surcharges</dt>
            <dd className="font-medium text-emerald-700">Included</dd>
          </div>
          <div className="flex items-center justify-between text-[#506573]">
            <dt>Atomic Seat Hold Fee</dt>
            <dd className="font-medium text-[#1E2C35]">Complimentary</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-dashed border-[#D5E0E6] pt-4">
            <dt className="text-sm font-semibold text-[#1E2C35]">
              {isServerTotal ? "Total Due" : "Estimated Total"}
            </dt>
            <dd className="font-serif-display text-3xl font-semibold tabular-nums text-[#1E2C35]">
              {formatCurrency(computedTotal)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 space-y-2.5">
          <div className="flex items-start gap-2 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] p-3 text-[11px] leading-relaxed text-[#5E717D]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5C7A8C]" />
            <span>
              {isServerTotal
                ? "Final fare locked and verified by the server at reservation."
                : "Final ticket price and seat availability are verified on the server during reservation."}
            </span>
          </div>
          <div className="flex items-center gap-2 px-1 text-[11px] text-[#6E808C]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Free cancellation prior to flight departure</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
