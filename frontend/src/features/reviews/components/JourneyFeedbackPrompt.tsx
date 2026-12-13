import { ChevronLeft, ChevronRight, MessageSquareQuote, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import type { Booking } from "@/features/bookings/types/booking.types";
import { formatDateShort } from "@/utils/formatters";
import { useReviewEligibleBookings } from "../hooks/useReviews";
import { ReviewSubmissionModal } from "./ReviewSubmissionModal";

const SNOOZE_STORAGE_KEY = "airbooking_review_prompt_snoozed_v1";

function readSnoozedBookingIds(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(SNOOZE_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeSnoozedBookingIds(ids: Set<string>): void {
  try {
    window.sessionStorage.setItem(
      SNOOZE_STORAGE_KEY,
      JSON.stringify(Array.from(ids)),
    );
  } catch {
    // Ignore storage unavailability cleanly.
  }
}

export function JourneyFeedbackPrompt() {
  const { isAuthenticated, isApproved, isAdmin } = useAuth();
  const canPrompt = isAuthenticated && isApproved && !isAdmin;

  const { data } = useReviewEligibleBookings(canPrompt);
  const [snoozedIds, setSnoozedIds] = useState<Set<string>>(() =>
    readSnoozedBookingIds(),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [modalBooking, setModalBooking] = useState<Booking | null>(null);

  const visibleEligible = useMemo(() => {
    const list = data?.results ?? [];
    return list.filter(
      (booking) =>
        booking.review_eligibility === "ELIGIBLE" &&
        !snoozedIds.has(booking.id),
    );
  }, [data, snoozedIds]);

  if (!canPrompt || visibleEligible.length === 0) {
    return null;
  }

  const safeIndex = activeIndex % visibleEligible.length;
  const activeBooking = visibleEligible[safeIndex];

  const handleSnoozeBooking = (bookingId: string) => {
    const next = new Set(snoozedIds);
    next.add(bookingId);
    writeSnoozedBookingIds(next);
    setSnoozedIds(next);
    setActiveIndex(0);
  };

  return (
    <>
      <aside
        aria-label="Completed journey review prompt"
        className="fixed bottom-3 right-3 z-40 w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-xl sm:bottom-5 sm:right-5 sm:w-[calc(100vw-2.5rem)] sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E717D]">
            <MessageSquareQuote className="h-3.5 w-3.5 text-[#334856]" />
            Completed Journey
          </div>
          <button
            type="button"
            aria-label="Dismiss review prompt"
            onClick={() => handleSnoozeBooking(activeBooking.id)}
            className="rounded-full p-1 text-[#6E808C] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#1E2C35]">
          How was your journey?
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-[#5E717D]">
          Share your experience aboard{" "}
          <span className="font-semibold text-[#1E2C35]">
            {activeBooking.flight.airline} {activeBooking.flight.flight_number}
          </span>{" "}
          ({activeBooking.flight.origin_iata} &rarr;{" "}
          {activeBooking.flight.destination_iata},{" "}
          {formatDateShort(activeBooking.flight.departure_time)}).
        </p>

        {visibleEligible.length > 1 && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-[#F8FAFB] px-3 py-1.5 text-[11px] text-[#5E717D]">
            <span>
              Trip {safeIndex + 1} of {visibleEligible.length} awaiting review
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous completed trip"
                onClick={() =>
                  setActiveIndex(
                    (prev) =>
                      (prev - 1 + visibleEligible.length) %
                      visibleEligible.length,
                  )
                }
                className="rounded p-0.5 hover:bg-[#E6EDF1]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next completed trip"
                onClick={() =>
                  setActiveIndex((prev) => (prev + 1) % visibleEligible.length)
                }
                className="rounded p-0.5 hover:bg-[#E6EDF1]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="flex-1 rounded-full"
            onClick={() => setModalBooking(activeBooking)}
          >
            Submit Review
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-full"
            onClick={() => handleSnoozeBooking(activeBooking.id)}
          >
            Remind Me Later
          </Button>
        </div>
      </aside>

      <ReviewSubmissionModal
        booking={modalBooking}
        isOpen={Boolean(modalBooking)}
        onClose={() => setModalBooking(null)}
      />
    </>
  );
}
