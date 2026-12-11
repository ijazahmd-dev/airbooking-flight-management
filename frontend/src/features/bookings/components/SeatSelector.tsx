import { Minus, Plus, Users } from "lucide-react";

interface SeatSelectorProps {
  value: number;
  maxSeats: number;
  disabled?: boolean;
  error?: string;
  onChange: (seats: number) => void;
}

export function SeatSelector({
  value,
  maxSeats,
  disabled = false,
  error,
  onChange,
}: SeatSelectorProps) {
  const safeMax = Math.max(0, maxSeats);
  const canDecrement = !disabled && value > 1;
  const canIncrement = !disabled && value < safeMax;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          htmlFor="seat-count-input"
          className="text-sm font-medium text-slate-700"
        >
          Number of Seats
        </label>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <Users className="h-3.5 w-3.5" />
          {safeMax} available
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Decrease seats"
          disabled={!canDecrement}
          onClick={() => onChange(Math.max(1, value - 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>

        <input
          id="seat-count-input"
          type="number"
          min={1}
          max={Math.max(1, safeMax)}
          value={value}
          disabled={disabled || safeMax === 0}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            if (Number.isNaN(parsed)) {
              onChange(1);
              return;
            }
            onChange(Math.min(Math.max(1, parsed), Math.max(1, safeMax)));
          }}
          className="h-10 w-20 rounded-lg border border-slate-300 bg-white text-center text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200 disabled:bg-slate-50"
        />

        <button
          type="button"
          aria-label="Increase seats"
          disabled={!canIncrement}
          onClick={() => onChange(Math.min(safeMax, value + 1))}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}

