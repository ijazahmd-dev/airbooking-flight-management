import {
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Star,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { formatDateShort } from "@/utils/formatters";
import {
  useFlightReviewSummary,
  useFlightReviews,
} from "../hooks/useReviews";
import { StarRatingSelector } from "./StarRatingSelector";

interface FlightReviewsSectionProps {
  flightId: string;
  flightNumber: string;
}

const RATING_BUCKETS: Array<"5" | "4" | "3" | "2" | "1"> = [
  "5",
  "4",
  "3",
  "2",
  "1",
];

export function FlightReviewsSection({
  flightId,
  flightNumber,
}: FlightReviewsSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [page, setPage] = useState(1);

  const summaryQuery = useFlightReviewSummary(flightId, true);
  const reviewsQuery = useFlightReviews(flightId, page, isExpanded);

  const summary = summaryQuery.data;
  const totalReviews = summary?.total_reviews ?? 0;
  const averageRating = summary?.average_rating;

  const reviewsData = reviewsQuery.data;
  const totalPages = reviewsData ? Math.max(1, Math.ceil(reviewsData.count / 10)) : 1;

  return (
    <section className="rounded-2xl border border-[#E6EDF1] bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5E717D]">
            Verified Passenger Feedback
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-xl font-semibold text-[#1E2C35]">
              Passenger Reviews
            </h2>
            {summaryQuery.isLoading ? (
              <span className="h-5 w-28 animate-pulse rounded-full bg-[#EEF2F4]" />
            ) : totalReviews > 0 && averageRating !== null && averageRating !== undefined ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6EDF1] bg-[#F8FAFB] px-3 py-1 text-xs font-medium text-[#1E2C35]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                <span className="font-semibold tabular-nums">
                  {averageRating.toFixed(1)}
                </span>
                <span className="text-[#6E808C]">
                  ({totalReviews} {totalReviews === 1 ? "review" : "reviews"})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#E6EDF1] bg-[#F8FAFB] px-3 py-1 text-xs text-[#6E808C]">
                No reviews yet
              </span>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          className="w-full rounded-full px-5 sm:w-auto"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          <MessageSquare className="h-4 w-4" />
          {isExpanded ? "Hide Passenger Reviews" : "Read Passenger Reviews"}
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </Button>
      </div>

      {isExpanded && (
        <div className="mt-6 space-y-6 border-t border-[#E6EDF1] pt-6">
          {summary && totalReviews > 0 && (
            <div className="grid gap-6 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-5 md:grid-cols-12">
              <div className="flex flex-col justify-center md:col-span-4 md:border-r md:border-[#E6EDF1] md:pr-6">
                <p className="font-serif text-4xl font-semibold tabular-nums text-[#1E2C35]">
                  {averageRating !== null && averageRating !== undefined
                    ? averageRating.toFixed(1)
                    : "—"}
                </p>
                <div className="mt-2">
                  <StarRatingSelector
                    value={averageRating ?? 0}
                    readOnly
                    size="md"
                    label={`Average rating for flight ${flightNumber}`}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[#6E808C]">
                  Based on {totalReviews} verified passenger{" "}
                  {totalReviews === 1 ? "journey" : "journeys"}
                </p>
              </div>

              <div className="space-y-2 md:col-span-8">
                {RATING_BUCKETS.map((starKey) => {
                  const count = summary.rating_distribution[starKey] ?? 0;
                  const pct =
                    totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                  return (
                    <div key={starKey} className="flex items-center gap-3 text-xs">
                      <span className="w-8 font-medium tabular-nums text-[#334856]">
                        {starKey} ★
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E6EDF1]">
                        <div
                          className="h-full rounded-full bg-[#334856] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right tabular-nums text-[#6E808C]">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {reviewsQuery.isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-24 animate-pulse rounded-xl border border-[#E6EDF1] bg-[#FAFBFB]"
                />
              ))}
            </div>
          ) : reviewsQuery.isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800">
              <p>Unable to load passenger reviews right now.</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-3 rounded-full"
                onClick={() => void reviewsQuery.refetch()}
              >
                Try Again
              </Button>
            </div>
          ) : !reviewsData || reviewsData.results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D5E0E6] bg-[#FAFBFB] px-6 py-8 text-center">
              <p className="text-sm font-medium text-[#1E2C35]">
                No passenger reviews yet for flight {flightNumber}
              </p>
              <p className="mt-1 text-xs text-[#6E808C]">
                Verified travelers can rate and review this flight once their
                journey is complete.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviewsData.results.map((review) => (
                <article
                  key={review.id}
                  className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#1E2C35]">
                        {review.reviewer_display_name}
                      </span>
                      <span className="rounded-full bg-[#EEF2F4] px-2.5 py-0.5 text-[11px] font-medium text-[#465B68]">
                        Verified Passenger
                      </span>
                      {review.is_edited && (
                        <span className="text-[11px] text-[#6E808C]">
                          Edited
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#6E808C]">
                      {formatDateShort(review.created_at)}
                    </span>
                  </div>
                  <div className="mt-2">
                    <StarRatingSelector
                      value={review.rating}
                      readOnly
                      size="sm"
                      label={`Rating by ${review.reviewer_display_name}`}
                    />
                  </div>
                  {review.comment ? (
                    <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-[#334856]">
                      {review.comment}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs italic text-[#7B8E9B]">
                      Rated without a written comment.
                    </p>
                  )}
                </article>
              ))}

              {reviewsData.count > 10 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] pt-4 text-xs text-[#5E717D]">
                  <span>
                    Page <strong className="text-[#1E2C35]">{page}</strong> of{" "}
                    <strong className="text-[#1E2C35]">{totalPages}</strong> (
                    {reviewsData.count} total)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="rounded-full px-4"
                      disabled={!reviewsData.previous}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="rounded-full px-4"
                      disabled={!reviewsData.next}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

