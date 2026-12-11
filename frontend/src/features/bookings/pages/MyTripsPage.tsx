import { AlertCircle, Briefcase, PlaneTakeoff, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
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
  const [cancellingBooking, setCancellingBooking] = useState<Booking | null>(null);

  const queryParams: BookingQueryParams = {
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
  };

  const { data, isLoading, isFetching, isError, error } = useBookings(queryParams);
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

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;
  const parsedError = isError
    ? parseApiError(error, "Unable to load your bookings.")
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Trips
          </h1>
          <p className="text-sm text-slate-600">
            View upcoming and past flights, complete pending payments, or cancel eligible bookings.
          </p>
        </div>

        <Link
          to="/flights"
          className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          <PlaneTakeoff className="h-4 w-4" />
          Book New Flight
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {TRIP_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div className="space-y-1">
            <label
              htmlFor="mytrips-search"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                id="mytrips-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Ref, flight, airport..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mytrips-payment-status"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            >
              <option value="">All Payment Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mytrips-dep-from"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="mytrips-dep-to"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <div className="flex gap-2">
            <select
              aria-label="Sort bookings"
              value={ordering}
              onChange={(e) => {
                setOrdering(e.target.value as BookingOrdering);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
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
              onClick={handleResetFilters}
              title="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((item) => (
            <Card key={item} className="h-36 animate-pulse bg-slate-100/70 p-6" />
          ))}
        </div>
      ) : isError ? (
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Could not load your trips</p>
            <p className="mt-0.5 text-xs">{parsedError?.message}</p>
          </div>
        </Card>
      ) : !data || data.results.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <Briefcase className="h-10 w-10 text-slate-300" />
          <p className="text-base font-semibold text-slate-900">
            No trips found
          </p>
          <p className="max-w-md text-xs text-slate-500">
            {activeTab === "all" && !search && !paymentStatus && !departureFrom && !departureTo
              ? "You haven't booked any flights yet. Search available routes to plan your next trip."
              : "No bookings match the selected filters."}
          </p>
          <div className="mt-1 flex gap-2">
            {activeTab !== "all" || search || paymentStatus || departureFrom || departureTo ? (
              <Button size="sm" variant="secondary" onClick={handleResetFilters}>
                Clear Filters
              </Button>
            ) : null}
            <Link
              to="/flights"
              className="inline-flex items-center rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
            >
              Browse Flights
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing <span className="font-semibold text-slate-900">{data.results.length}</span> of{" "}
              <span className="font-semibold text-slate-900">{data.count}</span> booking(s)
            </span>
            {isFetching && <span className="text-sky-600">Refreshing...</span>}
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
            <Card className="flex items-center justify-between px-5 py-3 text-xs text-slate-600">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!data.previous}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!data.next}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </Card>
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

