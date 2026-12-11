import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Landmark,
  Smartphone,
  Wallet,
  XCircle,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { BookingStatusBadge } from "../components/BookingStatusBadge";
import { PriceSummaryCard } from "../components/PriceSummaryCard";
import {
  useBookingDetail,
  useCancelBookingMutation,
  usePayBookingMutation,
} from "../hooks/useBookings";
import type { PaymentMethod } from "../types/booking.types";

const paymentSchema = z.object({
  payment_method: z.enum(["CARD", "UPI", "NET_BANKING", "WALLET"]),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

const PAYMENT_OPTIONS: Array<{
  value: PaymentMethod;
  label: string;
  description: string;
  icon: typeof CreditCard;
}> = [
  {
    value: "CARD",
    label: "Credit / Debit Card",
    description: "Simulated Visa / Mastercard checkout",
    icon: CreditCard,
  },
  {
    value: "UPI",
    label: "UPI",
    description: "Simulated instant UPI transfer",
    icon: Smartphone,
  },
  {
    value: "NET_BANKING",
    label: "Net Banking",
    description: "Simulated bank portal authorization",
    icon: Landmark,
  },
  {
    value: "WALLET",
    label: "Digital Wallet",
    description: "Simulated wallet balance payment",
    icon: Wallet,
  },
];

export function BookingPaymentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: booking, isLoading, isError } = useBookingDetail(id);
  const payMutation = usePayBookingMutation();
  const cancelMutation = useCancelBookingMutation();

  const { register, handleSubmit, watch } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { payment_method: "CARD" },
  });

  const selectedMethod = watch("payment_method");

  if (isLoading) {
    return <LoadingScreen message="Loading booking checkout..." />;
  }

  if (isError || !booking) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Booking not found</h1>
            <p className="mt-1 text-sm">
              This reservation does not exist, has expired, or belongs to another account.
            </p>
          </div>
        </Card>
        <Link
          to="/flights"
          className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
        >
          Browse Flights
        </Link>
      </div>
    );
  }

  const onSubmit = async (values: PaymentFormValues) => {
    const response = await payMutation.mutateAsync({
      id: booking.id,
      payload: { payment_method: values.payment_method },
    });
    if (response.booking.booking_status === "CONFIRMED") {
      navigate(`/bookings/${booking.id}/confirmation`, { replace: true });
    }
  };

  const handleCancelReservation = async () => {
    await cancelMutation.mutateAsync(booking.id);
  };

  if (booking.booking_status === "CONFIRMED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Booking Already Confirmed
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Reservation <span className="font-mono font-semibold">{booking.booking_reference}</span>{" "}
            has already been paid.
          </p>
          <Link
            to={`/bookings/${booking.id}/confirmation`}
            className="mt-6 inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            View Booking Confirmation
          </Link>
        </Card>
      </div>
    );
  }

  if (booking.booking_status === "FAILED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <XCircle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Simulated Payment Failed
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {booking.payment?.failure_reason ||
              "Payment could not be completed. Your reserved seats have been restored to the flight."}
          </p>
          {booking.payment?.transaction_reference && (
            <p className="mt-2 text-xs text-slate-500">
              Reference:{" "}
              <span className="font-mono">{booking.payment.transaction_reference}</span>
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to={`/flights/${booking.flight.id}/book`}
              className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              Try Booking Again
            </Link>
            <Link
              to="/flights"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Search Flights
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (booking.booking_status === "CANCELLED") {
    return (
      <div className="mx-auto max-w-xl py-8">
        <Card className="p-8 text-center">
          <AlertCircle className="mx-auto h-12 w-12 text-slate-500" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Reservation Cancelled
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Booking <span className="font-mono font-semibold">{booking.booking_reference}</span>{" "}
            was cancelled or expired, and seats were restored.
          </p>
          <Link
            to="/flights"
            className="mt-6 inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Search Available Flights
          </Link>
        </Card>
      </div>
    );
  }

  const busy = payMutation.isPending || cancelMutation.isPending;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Simulated Payment
          </h1>
          <p className="text-sm text-slate-600">
            Booking Reference:{" "}
            <span className="font-mono font-semibold text-slate-900">
              {booking.booking_reference}
            </span>
          </p>
        </div>
        <BookingStatusBadge status={booking.booking_status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">
            Choose Payment Method
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Simulated checkout &mdash; payment authorization and final outcome are controlled by the backend.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = selectedMethod === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                      active
                        ? "border-sky-500 bg-sky-50/70 ring-2 ring-sky-200"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      value={option.value}
                      disabled={busy}
                      className="mt-1 accent-sky-600"
                      {...register("payment_method")}
                    />
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                        <Icon className="h-4 w-4 text-sky-600" />
                        {option.label}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {option.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                isLoading={cancelMutation.isPending}
                onClick={() => void handleCancelReservation()}
              >
                Cancel Reservation
              </Button>

              <Button type="submit" size="lg" isLoading={payMutation.isPending} disabled={busy}>
                Complete Simulated Payment
              </Button>
            </div>
          </form>
        </Card>

        <div>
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
          />
        </div>
      </div>
    </div>
  );
}

