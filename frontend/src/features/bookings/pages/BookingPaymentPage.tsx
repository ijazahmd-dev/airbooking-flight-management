import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plane,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import { BookingStepIndicator } from "../components/BookingStepIndicator";
import { BookingStatusBadge } from "../components/BookingStatusBadge";
import {
  PaymentAuthorizationModal,
  type AuthorizationStage,
} from "../components/PaymentAuthorizationModal";
import { PriceSummaryCard } from "../components/PriceSummaryCard";
import { ReservationCountdown } from "../components/ReservationCountdown";
import { SimulatedGatewayForm } from "../components/SimulatedGatewayForm";
import {
  useBookingDetail,
  useCancelBookingMutation,
  usePayBookingMutation,
} from "../hooks/useBookings";
import type { PaymentMethod } from "../types/booking.types";
import {
  loadBookingCheckoutDraft,
  updateBookingPaymentDisplayLabel,
} from "../utils/bookingCheckoutSession";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function BookingPaymentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: booking, isLoading, isError } = useBookingDetail(id);
  const payMutation = usePayBookingMutation();
  const cancelMutation = useCancelBookingMutation();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authStage, setAuthStage] = useState<AuthorizationStage>("encrypting");
  const [activeInstrument, setActiveInstrument] = useState("Card");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (isLoading) {
    return <LoadingScreen message="Loading booking checkout..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              This reservation does not exist, has expired, or belongs to another account.
            </p>
          </div>
        </div>
        <Link
          to="/flights"
          className="inline-flex items-center rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#273843]"
        >
          Browse Flights
        </Link>
      </div>
    );
  }

  const handleAuthorizePayment = async ({
    paymentMethod,
    instrumentLabel,
  }: {
    paymentMethod: PaymentMethod;
    instrumentLabel: string;
  }) => {
    if (authModalOpen || payMutation.isPending || cancelMutation.isPending) {
      return;
    }

    setActiveInstrument(instrumentLabel);
    setAuthStage("encrypting");
    setAuthModalOpen(true);

    try {
      await sleep(650);
      if (!mountedRef.current) return;

      setAuthStage("verifying");

      const [response] = await Promise.all([
        payMutation.mutateAsync({
          id: booking.id,
          payload: { payment_method: paymentMethod },
        }),
        sleep(950),
      ]);

      if (!mountedRef.current) return;

      if (response.booking.booking_status === "CONFIRMED") {
        updateBookingPaymentDisplayLabel(booking.id, instrumentLabel);
        setAuthStage("confirming");
        await sleep(500);
        if (!mountedRef.current) return;

        setAuthStage("authorized");
        await sleep(650);
        if (!mountedRef.current) return;

        setAuthModalOpen(false);
        navigate(`/bookings/${booking.id}/confirmation`, { replace: true });
      } else {
        setAuthModalOpen(false);
      }
    } catch {
      if (mountedRef.current) {
        setAuthModalOpen(false);
      }
    }
  };

  const handleCancelReservation = async () => {
    await cancelMutation.mutateAsync(booking.id);
  };

  if (booking.booking_status === "CONFIRMED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-3xl border border-[#D5E0E6] bg-white p-8 text-center shadow-xs">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="font-serif-display mt-4 text-3xl font-semibold text-[#1E2C35]">
            Booking Already Confirmed
          </h1>
          <p className="mt-2 text-sm text-[#506573]">
            Reservation{" "}
            <span className="font-mono font-semibold text-[#1E2C35]">
              {booking.booking_reference}
            </span>{" "}
            has already been paid.
          </p>
          <Link
            to={`/bookings/${booking.id}/confirmation`}
            className="mt-6 inline-flex items-center rounded-full bg-[#334856] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#273843]"
          >
            View E-Ticket &amp; Receipt
          </Link>
        </div>
      </div>
    );
  }

  if (booking.booking_status === "FAILED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-3xl border border-[#D5E0E6] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <XCircle className="h-7 w-7" />
          </div>
          <h1 className="font-serif-display mt-4 text-3xl font-semibold text-[#1E2C35]">
            Simulated Payment Failed
          </h1>
          <p className="mt-2 text-sm text-[#506573]">
            {booking.payment?.failure_reason ||
              "Payment could not be completed. Your reserved seats have been restored to the flight."}
          </p>
          {booking.payment?.transaction_reference && (
            <p className="mt-2 text-xs text-[#6E808C]">
              Reference:{" "}
              <span className="font-mono">
                {booking.payment.transaction_reference}
              </span>
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={`/flights/${booking.flight.id}/book`}
              className="inline-flex items-center rounded-full bg-[#334856] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#273843]"
            >
              Try Booking Again
            </Link>
            <Link
              to="/flights"
              className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-5 py-2.5 text-sm font-medium text-[#334856] hover:bg-[#EEF2F4]"
            >
              Search Flights
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (booking.booking_status === "CANCELLED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-3xl border border-[#D5E0E6] bg-white p-8 text-center shadow-xs">
          <AlertCircle className="mx-auto h-12 w-12 text-[#5C7A8C]" />
          <h1 className="font-serif-display mt-4 text-3xl font-semibold text-[#1E2C35]">
            Reservation Cancelled
          </h1>
          <p className="mt-2 text-sm text-[#506573]">
            Booking{" "}
            <span className="font-mono font-semibold text-[#1E2C35]">
              {booking.booking_reference}
            </span>{" "}
            was cancelled or expired, and seats were restored.
          </p>
          <Link
            to="/flights"
            className="mt-6 inline-flex items-center rounded-full bg-[#334856] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#273843]"
          >
            Search Available Flights
          </Link>
        </div>
      </div>
    );
  }

  const checkoutDraft = loadBookingCheckoutDraft(booking.id);
  const busy = authModalOpen || payMutation.isPending || cancelMutation.isPending;
  const defaultCardholderName =
    checkoutDraft?.passengers[0] ||
    booking.user_full_name ||
    (user ? `${user.first_name} ${user.last_name}`.trim() : "");
  const seatPrefLabel =
    checkoutDraft?.seatPreference === "WINDOW"
      ? "Window Preference"
      : checkoutDraft?.seatPreference === "AISLE"
        ? "Aisle Preference"
        : undefined;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <BookingStepIndicator currentStep={2} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
            Complete Payment
          </h1>
          <p className="mt-0.5 text-sm text-[#506573]">
            Booking Reference:{" "}
            <span className="font-mono font-semibold text-[#1E2C35]">
              {booking.booking_reference}
            </span>{" "}
            &bull; {booking.flight.origin_iata} &rarr;{" "}
            {booking.flight.destination_iata}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ReservationCountdown createdAt={booking.created_at} />
          <BookingStatusBadge status={booking.booking_status} />
        </div>
      </div>

      {/* Compact Held Itinerary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E0E6] bg-white px-4 py-3.5 text-xs shadow-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-[#F8FAFB] px-3 py-1 font-semibold text-[#334856]">
            <Plane className="h-3.5 w-3.5 text-[#5C7A8C]" />
            {booking.flight.airline} &bull; {booking.flight.flight_number}
          </span>
          <span className="font-semibold text-[#1E2C35]">
            {booking.flight.origin_iata} ({formatTimeShort(booking.flight.departure_time)})
            {" → "}
            {booking.flight.destination_iata} ({formatTimeShort(booking.flight.arrival_time)})
          </span>
          <span className="inline-flex items-center gap-1 text-[#6E808C]">
            <Clock className="h-3.5 w-3.5 text-[#7C9BAE]" />
            {formatFlightDuration(booking.flight.duration_minutes)}
          </span>
        </div>
        <span className="text-[#5E717D]">
          {formatDateTime(booking.flight.departure_time)}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 lg:col-span-2">
          <SimulatedGatewayForm
            amount={booking.total_amount}
            bookingReference={booking.booking_reference}
            defaultCardholderName={defaultCardholderName}
            defaultEmail={booking.user_email || user?.email || ""}
            busy={busy}
            isCancelling={cancelMutation.isPending}
            isPaying={authModalOpen || payMutation.isPending}
            onCancelReservation={() => void handleCancelReservation()}
            onAuthorizePayment={(params) => void handleAuthorizePayment(params)}
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-24">
          <PriceSummaryCard
            flightNumber={booking.flight.flight_number}
            airline={booking.flight.airline}
            originIata={booking.flight.origin_iata}
            destinationIata={booking.flight.destination_iata}
            departureTime={booking.flight.departure_time}
            seats={booking.seats}
            unitPrice={booking.unit_price}
            totalAmount={booking.total_amount}
            isServerTotal
            bookingReference={booking.booking_reference}
            seatPreferenceLabel={seatPrefLabel}
          />
        </div>
      </div>

      <PaymentAuthorizationModal
        isOpen={authModalOpen}
        stage={authStage}
        amount={booking.total_amount}
        bookingReference={booking.booking_reference}
        routeLabel={`${booking.flight.origin_iata} → ${booking.flight.destination_iata}`}
        instrumentLabel={activeInstrument}
      />
    </div>
  );
}
