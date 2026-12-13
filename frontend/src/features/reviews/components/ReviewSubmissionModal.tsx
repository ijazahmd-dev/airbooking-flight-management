import { zodResolver } from "@hookform/resolvers/zod";
import { MessageSquareQuote, X } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import type { Booking } from "@/features/bookings/types/booking.types";
import { formatDateShort } from "@/utils/formatters";
import { useCreateReview, useUpdateReview } from "../hooks/useReviews";
import { StarRatingSelector } from "./StarRatingSelector";

const MAX_COMMENT_LENGTH = 1500;

const reviewSchema = z.object({
  rating: z
    .number()
    .int()
    .min(1, "Please select a rating between 1 and 5 stars.")
    .max(5, "Rating cannot exceed 5 stars."),
  comment: z
    .string()
    .max(
      MAX_COMMENT_LENGTH,
      `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`,
    ),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

interface ReviewSubmissionModalProps {
  booking: Booking | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReviewSubmissionModal({
  booking,
  isOpen,
  onClose,
  onSubmitted,
}: ReviewSubmissionModalProps) {
  const existingReview = booking?.review ?? null;
  const isEditing = Boolean(existingReview);

  const createMutation = useCreateReview();
  const updateMutation = useUpdateReview();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: existingReview?.rating ?? 0,
      comment: existingReview?.comment ?? "",
    },
  });

  useEffect(() => {
    if (isOpen && booking) {
      reset({
        rating: booking.review?.rating ?? 0,
        comment: booking.review?.comment ?? "",
      });
    }
  }, [isOpen, booking, reset]);

  if (!isOpen || !booking) {
    return null;
  }

  const ratingValue = watch("rating");
  const commentValue = watch("comment") ?? "";

  const onSubmit = async (values: ReviewFormValues) => {
    try {
      if (isEditing && existingReview) {
        await updateMutation.mutateAsync({
          id: existingReview.id,
          payload: {
            rating: values.rating,
            comment: values.comment.trim(),
          },
        });
      } else {
        await createMutation.mutateAsync({
          booking: booking.id,
          rating: values.rating,
          comment: values.comment.trim(),
        });
      }
      onSubmitted?.();
      onClose();
    } catch {
      // Errors are surfaced cleanly via useCreateReview / useUpdateReview onError toast.
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6EDF1] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E6EDF1] px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5E717D]">
              <MessageSquareQuote className="h-3.5 w-3.5" />
              {isEditing ? "Edit Journey Review" : "Passenger Review"}
            </div>
            <h2
              id="review-modal-title"
              className="mt-1 font-serif text-xl font-semibold text-[#1E2C35]"
            >
              {booking.flight.airline} • {booking.flight.flight_number}
            </h2>
            <p className="mt-0.5 text-xs text-[#6E808C]">
              {booking.flight.origin_iata} &rarr; {booking.flight.destination_iata} •{" "}
              {formatDateShort(booking.flight.departure_time)} • Ref{" "}
              <span className="font-mono font-medium text-[#334856]">
                {booking.booking_reference}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close review modal"
            className="rounded-full p-1.5 text-[#6E808C] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 px-4 py-4 sm:px-6 sm:py-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#5E717D]">
              Overall Flight Rating
            </label>
            <div className="mt-2">
              <StarRatingSelector
                value={ratingValue}
                onChange={(next) =>
                  setValue("rating", next, { shouldValidate: true })
                }
                size="lg"
                label="Overall flight rating"
              />
            </div>
            {errors.rating && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.rating.message}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="review-comment"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                Comments (Optional)
              </label>
              <span className="text-xs tabular-nums text-[#6E808C]">
                {commentValue.length} / {MAX_COMMENT_LENGTH}
              </span>
            </div>
            <textarea
              id="review-comment"
              rows={4}
              placeholder="Share feedback on cabin comfort, crew service, boarding, or punctuality..."
              className="mt-2 w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#334856] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#334856]/15"
              {...register("comment")}
            />
            {errors.comment && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {errors.comment.message}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[#E6EDF1] pt-4 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="w-full rounded-full px-6 sm:w-auto"
              isLoading={isPending}
            >
              {isEditing ? "Save Changes" : "Submit Review"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

