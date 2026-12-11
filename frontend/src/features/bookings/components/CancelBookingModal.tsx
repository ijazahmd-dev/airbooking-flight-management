import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/Button";
import { formatDateTime } from "@/utils/formatters";
import type { Booking } from "../types/booking.types";

interface CancelBookingModalProps {
  booking: Booking | null;
  isCancelling: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function CancelBookingModal({
  booking,
  isCancelling,
  onClose,
  onConfirm,
}: CancelBookingModalProps) {
  useEffect(() => {
    if (!booking) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isCancelling) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [booking, isCancelling, onClose]);

  if (!booking) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-booking-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h2
              id="cancel-booking-title"
              className="text-base font-bold text-slate-900"
            >
              Cancel Booking {booking.booking_reference}?
            </h2>
            <p className="text-sm text-slate-600">
              Flight{" "}
              <span className="font-semibold text-slate-900">
                {booking.flight.airline} {booking.flight.flight_number} (
                {booking.flight.origin_iata} &rarr; {booking.flight.destination_iata})
              </span>{" "}
              departing{" "}
              <span className="font-medium text-slate-800">
                {formatDateTime(booking.flight.departure_time)}
              </span>
              .
            </p>
            <p className="text-xs leading-relaxed text-slate-500">
              Confirming cancellation will release your {booking.seats} reserved seat(s) back to the flight if eligible under backend cancellation rules. This action cannot be undone.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={isCancelling}
            onClick={onClose}
          >
            Keep Booking
          </Button>
          <Button
            type="button"
            variant="danger"
            isLoading={isCancelling}
            onClick={() => void onConfirm()}
          >
            Confirm Cancellation
          </Button>
        </div>
      </div>
    </div>
  );
}

