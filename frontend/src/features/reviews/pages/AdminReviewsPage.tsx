import { Eye, EyeOff, MessageSquare, RotateCcw, Search, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { AdminConsoleHeader } from "@/features/admin/components/AdminConsoleHeader";
import { formatDateTime } from "@/utils/formatters";
import { StarRatingSelector } from "../components/StarRatingSelector";
import {
  useAdminReviews,
  useHideAdminReview,
  useRestoreAdminReview,
} from "../hooks/useReviews";
import type { AdminReview } from "../types/review.types";

export function AdminReviewsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<"" | "true" | "false">("");
  const [ratingFilter, setRatingFilter] = useState<"" | "1" | "2" | "3" | "4" | "5">("");
  const [ordering, setOrdering] = useState<
    "-created_at" | "created_at" | "-rating" | "rating"
  >("-created_at");
  const [inspectedReview, setInspectedReview] = useState<AdminReview | null>(null);

  const { data, isLoading, isFetching, isError } = useAdminReviews({
    page,
    page_size: 10,
    search,
    is_visible: visibilityFilter,
    rating: ratingFilter,
    ordering,
  });

  const hideMutation = useHideAdminReview();
  const restoreMutation = useRestoreAdminReview();
  const isMutating = hideMutation.isPending || restoreMutation.isPending;

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  const handleReset = () => {
    setPage(1);
    setSearch("");
    setVisibilityFilter("");
    setRatingFilter("");
    setOrdering("-created_at");
  };

  return (
    <div className="space-y-6">
      <AdminConsoleHeader
        title="Passenger Reviews"
        description="Inspect verified passenger feedback, monitor rating quality, and moderate review visibility."
      />

      <section className="rounded-2xl border border-[#E6EDF1] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E808C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search booking ref, passenger, flight, or comment..."
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-10 pr-3.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#334856] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by visibility"
              value={visibilityFilter}
              onChange={(e) => {
                setVisibilityFilter(e.target.value as "" | "true" | "false");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            >
              <option value="">All Visibility</option>
              <option value="true">Visible Only</option>
              <option value="false">Hidden Only</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by star rating"
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(
                  e.target.value as "" | "1" | "2" | "3" | "4" | "5",
                );
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            >
              <option value="">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>

          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
            <select
              aria-label="Sort reviews"
              value={ordering}
              onChange={(e) => {
                setOrdering(
                  e.target.value as
                    | "-created_at"
                    | "created_at"
                    | "-rating"
                    | "rating",
                );
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#334856] focus:outline-none"
            >
              <option value="-created_at">Newest First</option>
              <option value="created_at">Oldest First</option>
              <option value="-rating">Highest Rating</option>
              <option value="rating">Lowest Rating</option>
            </select>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-xl px-3 py-2"
              onClick={handleReset}
              aria-label="Reset review filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E6EDF1] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Unable to load passenger reviews.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-[#9AAAB5]" />
            <p className="mt-2 text-sm font-medium text-[#1E2C35]">
              No reviews match the selected filters
            </p>
            <p className="mt-1 text-xs text-[#6E808C]">
              Passenger reviews appear here automatically after verified bookings
              are rated.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="block min-w-full divide-y divide-[#E6EDF1] text-left text-sm md:table">
                <thead className="hidden bg-[#F8FAFB] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D] md:table-header-group">
                  <tr>
                    <th className="px-5 py-3.5">Flight &amp; Booking</th>
                    <th className="px-5 py-3.5">Passenger</th>
                    <th className="px-5 py-3.5">Rating &amp; Comment</th>
                    <th className="px-5 py-3.5">Visibility</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="block divide-y divide-[#E6EDF1] md:table-row-group">
                  {data.results.map((review) => (
                    <tr
                      key={review.id}
                      className="block space-y-2.5 p-4 hover:bg-[#FAFBFB] md:table-row md:space-y-0 md:p-0"
                    >
                      <td className="block md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <div className="flex items-start justify-between gap-2 md:block">
                          <div>
                            <p className="font-semibold text-[#1E2C35]">
                              {review.flight.flight_number} ({review.flight.origin_iata}{" "}
                              &rarr; {review.flight.destination_iata})
                            </p>
                            <p className="font-mono text-xs text-[#6E808C]">
                              {review.booking_reference}
                            </p>
                          </div>
                          <div className="md:hidden">
                            {review.is_visible ? (
                              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                                Visible
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                                Hidden
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="block md:table-cell md:px-5 md:py-4">
                        <p className="font-medium text-[#1E2C35]">
                          {review.user_full_name}
                        </p>
                        <p className="break-all text-xs text-[#6E808C]">
                          {review.user_email}
                        </p>
                      </td>
                      <td className="block md:table-cell md:max-w-xs md:px-5 md:py-4">
                        <StarRatingSelector
                          value={review.rating}
                          readOnly
                          size="sm"
                        />
                        <p className="mt-1 line-clamp-2 text-xs text-[#465B68]">
                          {review.comment || (
                            <span className="italic text-[#9AAAB5]">
                              No written comment
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="hidden md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        {review.is_visible ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Visible
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            Hidden
                          </span>
                        )}
                      </td>
                      <td className="block text-xs text-[#6E808C] md:table-cell md:whitespace-nowrap md:px-5 md:py-4">
                        <span className="mr-1.5 font-semibold uppercase tracking-[0.1em] text-[#7B8E9B] md:hidden">
                          Submitted:
                        </span>
                        {formatDateTime(review.created_at)}
                      </td>
                      <td className="block pt-1 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:pt-4 md:text-right">
                        <div className="flex flex-wrap items-center gap-2 md:inline-flex">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="rounded-full px-3"
                            onClick={() => setInspectedReview(review)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                          {review.is_visible ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="rounded-full px-3 text-rose-700 hover:bg-rose-50"
                              disabled={isMutating}
                              onClick={() => hideMutation.mutate(review.id)}
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                              Hide
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              className="rounded-full px-3"
                              disabled={isMutating}
                              onClick={() => restoreMutation.mutate(review.id)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restore
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.count > 10 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 text-xs text-[#5E717D] sm:px-6">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} reviews){isFetching ? " • Updating..." : ""}
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {inspectedReview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Inspect review details"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6EDF1] bg-white p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5E717D]">
                  Review Moderation Detail
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1E2C35]">
                  {inspectedReview.flight.airline} •{" "}
                  {inspectedReview.flight.flight_number}
                </h3>
                <p className="break-all text-xs text-[#6E808C]">
                  Booking Ref: {inspectedReview.booking_reference} •{" "}
                  {inspectedReview.user_full_name} ({inspectedReview.user_email})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close inspect dialog"
                onClick={() => setInspectedReview(null)}
                className="rounded-full p-1 text-[#6E808C] hover:bg-[#EEF2F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4">
              <div className="flex items-center justify-between">
                <StarRatingSelector
                  value={inspectedReview.rating}
                  readOnly
                  size="md"
                />
                <span className="text-xs text-[#6E808C]">
                  {formatDateTime(inspectedReview.created_at)}
                </span>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#334856]">
                {inspectedReview.comment || "No written comment submitted."}
              </p>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                className="rounded-full px-5"
                onClick={() => setInspectedReview(null)}
              >
                Close
              </Button>
              {inspectedReview.is_visible ? (
                <Button
                  type="button"
                  variant="danger"
                  className="rounded-full px-5"
                  isLoading={isMutating}
                  onClick={async () => {
                    const res = await hideMutation.mutateAsync(
                      inspectedReview.id,
                    );
                    setInspectedReview(res.review);
                  }}
                >
                  Hide Review
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  className="rounded-full px-5"
                  isLoading={isMutating}
                  onClick={async () => {
                    const res = await restoreMutation.mutateAsync(
                      inspectedReview.id,
                    );
                    setInspectedReview(res.review);
                  }}
                >
                  Restore Review
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
