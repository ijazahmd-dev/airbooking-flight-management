import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

interface ReservationCountdownProps {
  createdAt: string;
  holdMinutes?: number;
}

function getRemainingSeconds(createdAt: string, holdMinutes: number): number {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return 0;
  const expiresMs = createdMs + holdMinutes * 60 * 1000;
  return Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
}

export function ReservationCountdown({
  createdAt,
  holdMinutes = 15,
}: ReservationCountdownProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    getRemainingSeconds(createdAt, holdMinutes),
  );

  useEffect(() => {
    setRemainingSeconds(getRemainingSeconds(createdAt, holdMinutes));
    const timer = window.setInterval(() => {
      setRemainingSeconds(getRemainingSeconds(createdAt, holdMinutes));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [createdAt, holdMinutes]);

  if (remainingSeconds <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#506573]">
        <Clock className="h-3.5 w-3.5 text-[#5C7A8C]" />
        15-min seat hold window
      </span>
    );
  }

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const isUrgent = remainingSeconds <= 120;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
        isUrgent
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-[#D5E0E6] bg-white text-[#1E2C35]"
      }`}
    >
      <Clock
        className={`h-3.5 w-3.5 ${isUrgent ? "text-amber-600" : "text-[#5C7A8C]"}`}
      />
      Hold expires in {formatted}
    </span>
  );
}

