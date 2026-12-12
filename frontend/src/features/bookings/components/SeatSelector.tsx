import { Minus, Plus, Users } from "lucide-react";

interface SeatSelectorProps {
  value: number;
  maxSeats: number;
  disabled?: boolean;
  error?: string;
  onChange: (seats: number) => void;
}

const PRESET_COUNTS = [1, 2, 3, 4];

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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label
            htmlFor="seat-count-input"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]"
          >
            Number of Seats
          </label>
          <p className="mt-0.5 text-xs text-[#6E808C]">
            Adjacent seats are prioritized automatically during check-in.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-[#F8FAFB] px-3 py-1 text-xs font-medium text-[#334856]">
          <Users className="h-3.5 w-3.5 text-[#5C7A8C]" />
          {safeMax} available
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] p-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Decrease seats"
            disabled={!canDecrement}
            onClick={() => onChange(Math.max(1, value - 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D5E0E6] bg-white text-[#1E2C35] transition-colors hover:bg-[#EEF2F4] disabled:cursor-not-allowed disabled:opacity-40"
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
            className="h-10 w-20 rounded-xl border border-[#D5E0E6] bg-white text-center text-sm font-semibold tabular-nums text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6] disabled:bg-[#F3F6F8]"
          />

          <button
            type="button"
            aria-label="Increase seats"
            disabled={!canIncrement}
            onClick={() => onChange(Math.min(safeMax, value + 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D5E0E6] bg-white text-[#1E2C35] transition-colors hover:bg-[#EEF2F4] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_COUNTS.filter((preset) => preset <= safeMax).map((preset) => {
            const active = value === preset;
            return (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => onChange(preset)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#334856] bg-[#334856] text-white"
                    : "border-[#D5E0E6] bg-white text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
                }`}
              >
                {preset} {preset === 1 ? "Seat" : "Seats"}
              </button>
            );
          })}
        </div>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
