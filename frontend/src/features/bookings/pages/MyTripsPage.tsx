import {
  AlertCircle,
  Briefcase,
  PlaneTakeoff,
  RotateCcw,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { parseApiError } from "@/utils/apiError";
import { BookingCard } from "../components/BookingCard";
import { CancelBookingModal } from "../components/CancelBookingModal";
import { useBookings, useCancelBookingMutation } from "../hooks/useBookings";
import type {
  Booking,
  BookingOrdering,
  BookingQueryParams,
  PaymentStatus,
} from "../types/booking.types";

type TripTabId = "all" | "upcoming" | "past" | "pending" | "cancelled" | "failed";

const TRIP_TABS: Array<{ id: TripTabId; label: string }> = [
  { id: "all", label: "All Bookings" },
  { id: "upcoming", label: "Upcoming Trips" },
  { id: "past", label: "Past Trips" },
  { id: "pending", label: "Pending Payment" },
  { id: "cancelled", label: "Cancelled" },
  { id: "failed", label: "Failed" },
];

export function MyTripsPage() {
  const [activeTab, setActiveTab] = useState<TripTabId>("all");
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const [departureFrom, setDepartureFrom] = useState("");
  const [departureTo, setDepartureTo] = useState("");
  const [ordering, setOrdering] = useState<BookingOrdering>("-created_at");
  const [page, setPage] = useState(1);
  const [cancellingBooking, setCancellingBooking] = useState<Booking | null>(
    null,
  );

  const queryParams = useMemo<BookingQueryParams>(
    () => ({
      mine: true,
      page,
      page_size: 10,
      ordering,
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(paymentStatus ? { payment_status: paymentStatus } : {}),
      ...(departureFrom ? { departure_from: departureFrom } : {}),
      ...(departureTo ? { departure_to: departureTo } : {}),
      ...(activeTab === "upcoming" ? { trip_type: "upcoming" } : {}),
      ...(activeTab === "past" ? { trip_type: "past" } : {}),
      ...(activeTab === "pending" ? { booking_status: "PENDING_PAYMENT" } : {}),
      ...(activeTab === "cancelled" ? { booking_status: "CANCELLED" } : {}),
      ...(activeTab === "failed" ? { booking_status: "FAILED" } : {}),
    }),
    [
      activeTab,
      departureFrom,
      departureTo,
      ordering,
      page,
      paymentStatus,
      search,
    ],
  );

  const { data, isLoading, isFetching, isError, error } =
    useBookings(queryParams);
  const cancelMutation = useCancelBookingMutation();

  const handleTabChange = (tab: TripTabId) => {
    setActiveTab(tab);
    setPage(1);
  };

  const handleResetFilters = () => {
    setActiveTab("all");
    setSearch("");
    setPaymentStatus("");
    setDepartureFrom("");
    setDepartureTo("");
    setOrdering("-created_at");
    setPage(1);
  };

  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return;
    try {
      await cancelMutation.mutateAsync(cancellingBooking.id);
      setCancellingBooking(null);
    } catch {
      // Error notification is handled by useCancelBookingMutation
    }
  };

  const hasActiveFilters = Boolean(
    activeTab !== "all" ||
      search.trim() ||
      paymentStatus ||
      departureFrom ||
      departureTo,
  );
  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;
  const parsedError = isError
    ? parseApiError(error, "Unable to load your bookings.")
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6EDF1] pb-5">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            Traveler Ledger
          </span>
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
            My Trips
          </h1>
          <p className="text-sm text-[#506573]">
            Manage upcoming itineraries, settle pending holds, inspect receipts, or cancel eligible bookings. Booking and flight alert emails are queued asynchronously to your registered email address.
          </p>
        </div>

        <Link
          to="/flights"
          className="inline-flex items-center gap-2 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white shadow-xs transition hover:bg-[#273843]"
        >
          <PlaneTakeoff className="h-3.5 w-3.5" />
          Book New Flight
        </Link>
      </div>

      {/* Category Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TRIP_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#334856] bg-[#334856] text-white"
                  : "border-[#D5E0E6] bg-white text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <section className="rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:items-end">
          <div className="space-y-1.5">
            <label
              htmlFor="mytrips-search"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Search Itinerary
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
              <input
                id="mytrips-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Ref, flight, airport..."
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-9 pr-3 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mytrips-payment-status"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Payment Status
            </label>
            <select
              id="mytrips-payment-status"
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value as PaymentStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value="">All Payment Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mytrips-dep-from"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Departure From
            </label>
            <input
              id="mytrips-dep-from"
              type="date"
              value={departureFrom}
              onChange={(e) => {
                setDepartureFrom(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="mytrips-dep-to"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Departure To
            </label>
            <input
              id="mytrips-dep-to"
              type="date"
              value={departureTo}
              onChange={(e) => {
                setDepartureTo(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Sort By
            </span>
            <div className="flex gap-2">
              <select
                aria-label="Sort bookings"
                value={ordering}
                onChange={(e) => {
                  setOrdering(e.target.value as BookingOrdering);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              >
                <option value="-created_at">Newest Booked</option>
                <option value="created_at">Oldest Booked</option>
                <option value="flight__departure_time">Earliest Departure</option>
                <option value="-flight__departure_time">Latest Departure</option>
                <option value="-total_amount">Highest Amount</option>
              </select>
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl px-3"
                onClick={handleResetFilters}
                title="Reset filters"
              >
                <RotateCcw className="h-4 w-4 text-[#5C7A8C]" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Results List */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-44 animate-pulse rounded-2xl border border-[#D5E0E6] bg-white/80 p-6"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Could not load your trips</p>
            <p className="mt-0.5 text-xs">{parsedError?.message}</p>
          </div>
        </div>
      ) : !data || data.results.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#D5E0E6] bg-white p-12 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#F8FAFB] text-[#7C9BAE]">
            <Briefcase className="h-6 w-6" />
          </div>
          <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
            No trips found
          </p>
          <p className="max-w-md text-xs text-[#5E717D]">
            {!hasActiveFilters
              ? "You haven't booked any flights yet. Search available routes to plan your next trip."
              : "No bookings match the selected filters."}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters && (
              <Button
                size="sm"
                variant="secondary"
                className="rounded-full px-4"
                onClick={handleResetFilters}
              >
                Clear Filters
              </Button>
            )}
            <Link
              to="/flights"
              className="inline-flex items-center rounded-full bg-[#334856] px-4 py-2 text-xs font-medium text-white hover:bg-[#273843]"
            >
              Browse Flights
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1 text-xs text-[#5E717D]">
            <span>
              Showing{" "}
              <span className="font-semibold text-[#1E2C35]">
                {data.results.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-[#1E2C35]">
                {data.count}
              </span>{" "}
              booking(s)
            </span>
            {isFetching && (
              <span className="font-medium text-[#5C7A8C]">Refreshing...</span>
            )}
          </div>

          <div className="space-y-4">
            {data.results.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onRequestCancel={setCancellingBooking}
              />
            ))}
          </div>

          {data.count > 10 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E0E6] bg-white px-4 py-3 text-xs text-[#5E717D] shadow-xs sm:px-5">
              <span>
                Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                of{" "}
                <span className="font-semibold text-[#1E2C35]">
                  {totalPages}
                </span>
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full px-4"
                  disabled={!data.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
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
        </div>
      )}

      <CancelBookingModal
        booking={cancellingBooking}
        isCancelling={cancelMutation.isPending}
        onClose={() => setCancellingBooking(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
