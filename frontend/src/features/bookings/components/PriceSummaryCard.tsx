import { Card } from "@/components/ui/Card";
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
}: PriceSummaryCardProps) {
  const numericUnit = Number.parseFloat(unitPrice) || 0;
  const computedTotal = totalAmount ?? (numericUnit * seats).toFixed(2);

  return (
    <Card className="p-6">
      <h2 className="text-base font-bold text-slate-900">Fare Summary</h2>
      <p className="mt-1 text-xs text-slate-500">
        {airline} &bull; {flightNumber} ({originIata} &rarr; {destinationIata})
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        Departure: {formatDateTime(departureTime)}
      </p>

      <dl className="mt-5 space-y-3 border-t border-slate-200 pt-4 text-sm">
        <div className="flex items-center justify-between text-slate-600">
          <dt>Ticket Price (per seat)</dt>
          <dd className="font-medium text-slate-900">{formatCurrency(unitPrice)}</dd>
        </div>
        <div className="flex items-center justify-between text-slate-600">
          <dt>Passengers / Seats</dt>
          <dd className="font-medium text-slate-900">{seats}</dd>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
          <dt>{isServerTotal ? "Total Due" : "Estimated Total"}</dt>
          <dd>{formatCurrency(computedTotal)}</dd>
        </div>
      </dl>

      <p className="mt-3 text-xs text-slate-400">
        {isServerTotal
          ? "Final amount locked and verified by the server at reservation."
          : "Final ticket price and seat availability are verified on the server during reservation."}
      </p>
    </Card>
  );
}

