import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/Button";
import type { AdminFlight } from "@/features/flights/types/flight.types";

interface DeleteFlightModalProps {
  flight: AdminFlight | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteFlightModal({
  flight,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteFlightModalProps) {
  useEffect(() => {
    if (!flight) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flight, isDeleting, onCancel]);

  if (!flight) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-flight-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        <div className="flex items-start gap-3.5 border-b border-[#E6EDF1] bg-[#F8FAFB] p-5 sm:p-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Schedule Removal
            </span>
            <h2
              id="delete-flight-title"
              className="font-serif-display text-xl font-semibold text-[#1E2C35] sm:text-2xl"
            >
              Delete Flight {flight.flight_number}?
            </h2>
          </div>
        </div>

        <div className="space-y-3 p-5 text-sm text-[#506573] sm:p-6">
          <p>
            This will permanently remove{" "}
            <span className="font-semibold text-[#1E2C35]">
              {flight.airline} ({flight.origin_iata} &rarr; {flight.destination_iata})
            </span>{" "}
            from inventory.
          </p>
          <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3 text-xs leading-relaxed text-[#5E717D]">
            Flights with existing reservations are protected and cannot be deleted. Update the flight status to Cancelled instead if passengers are booked.
          </p>

          <div className="flex flex-col-reverse gap-2.5 pt-3 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              onClick={onCancel}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              className="w-full rounded-full px-5 sm:w-auto"
              isLoading={isDeleting}
              onClick={() => void onConfirm()}
            >
              Delete Flight
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
