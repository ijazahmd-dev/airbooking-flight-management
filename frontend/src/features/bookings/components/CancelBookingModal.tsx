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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        <div className="flex items-start gap-3.5 border-b border-[#E6EDF1] bg-[#F8FAFB] p-5 sm:p-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Reservation Cancellation
            </span>
            <h2
              id="cancel-booking-title"
              className="font-serif-display text-xl font-semibold text-[#1E2C35] sm:text-2xl"
            >
              Cancel Booking {booking.booking_reference}?
            </h2>
          </div>
        </div>

        <div className="space-y-3 p-5 text-sm text-[#506573] sm:p-6">
          <p>
            Flight{" "}
            <span className="font-semibold text-[#1E2C35]">
              {booking.flight.airline} {booking.flight.flight_number} (
              {booking.flight.origin_iata} &rarr; {booking.flight.destination_iata})
            </span>{" "}
            departing{" "}
            <span className="font-medium text-[#1E2C35]">
              {formatDateTime(booking.flight.departure_time)}
            </span>
            .
          </p>
          <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3 text-xs leading-relaxed text-[#5E717D]">
            Confirming cancellation will release your {booking.seats} reserved seat(s) back to the flight if eligible under backend cancellation rules. This action cannot be undone.
          </p>

          <div className="flex flex-col-reverse gap-2.5 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              disabled={isCancelling}
              onClick={onClose}
            >
              Keep Booking
            </Button>
            <Button
              type="button"
              variant="danger"
              className="w-full rounded-full px-5 sm:w-auto"
              isLoading={isCancelling}
              onClick={() => void onConfirm()}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
