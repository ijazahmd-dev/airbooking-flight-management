import { AlertTriangle } from "lucide-react";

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
  if (!flight) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Delete Flight {flight.flight_number}?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              This will permanently remove{" "}
              <span className="font-medium text-slate-900">
                {flight.airline} ({flight.origin_iata} &rarr; {flight.destination_iata})
              </span>
              . Flights with existing bookings cannot be deleted.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={isDeleting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            isLoading={isDeleting}
            onClick={() => void onConfirm()}
          >
            Delete Flight
          </Button>
        </div>
      </div>
    </div>
  );
}

