import { Star } from "lucide-react";
import { useState } from "react";

interface StarRatingSelectorProps {
  value: number;
  onChange?: (rating: number) => void;
  readOnly?: boolean;
  size?: "sm" | "md" | "lg";
  label?: string;
}

const SIZE_CLASS_MAP = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-7 w-7",
};

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
};

export function StarRatingSelector({
  value,
  onChange,
  readOnly = false,
  size = "md",
  label = "Flight rating",
}: StarRatingSelectorProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const effectiveValue = hovered ?? value;
  const iconClass = SIZE_CLASS_MAP[size];

  if (readOnly) {
    const rounded = Math.round(value);
    return (
      <div
        className="inline-flex items-center gap-0.5"
        aria-label={`${label}: ${value} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${iconClass} ${
              star <= rounded
                ? "fill-amber-400 text-amber-500"
                : "text-[#D5E0E6]"
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex items-center gap-1.5"
        onMouseLeave={() => setHovered(null)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = star <= effectiveValue;
          const isSelected = star === value;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Rate ${star} ${star === 1 ? "star" : "stars"} (${RATING_LABELS[star]})`}
              onMouseEnter={() => setHovered(star)}
              onClick={() => onChange?.(star)}
              className="rounded-lg p-1.5 transition hover:bg-[#F3F6F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#334856]"
            >
              <Star
                className={`${iconClass} transition-colors ${
                  isFilled
                    ? "fill-amber-400 text-amber-500"
                    : "text-[#C9D6DE] hover:text-amber-400"
                }`}
              />
            </button>
          );
        })}
        {effectiveValue > 0 && (
          <span className="ml-2 text-xs font-medium text-[#5E717D]">
            {RATING_LABELS[effectiveValue] ?? ""}
          </span>
        )}
      </div>
    </div>
  );
}

