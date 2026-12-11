import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft, Plane, ShieldCheck } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import { useFlightDetail } from "@/features/flights/hooks/useFlights";
import { formatDateTime } from "@/utils/formatters";
import { PriceSummaryCard } from "../components/PriceSummaryCard";
import { SeatSelector } from "../components/SeatSelector";
import { useCreateBookingMutation } from "../hooks/useBookings";

const NON_BOOKABLE_STATUSES = new Set(["CANCELLED", "DEPARTED", "LANDED"]);

export function BookFlightPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: flight, isLoading, isError } = useFlightDetail(id);
  const createMutation = useCreateBookingMutation();

  const maxSeats = flight?.available_seats ?? 1;
  const bookingSchema = z.object({
    seats: z.coerce
      .number()
      .int("Seats must be a whole number.")
      .min(1, "Select at least 1 seat.")
      .max(Math.max(1, maxSeats), `Only ${maxSeats} seat(s) available.`),
  });

  type BookingFormValues = z.infer<typeof bookingSchema>;

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { seats: 1 },
  });

  const selectedSeats = watch("seats") || 1;

  useEffect(() => {
    if (flight && selectedSeats > flight.available_seats && flight.available_seats > 0) {
      setValue("seats", flight.available_seats);
    }
  }, [flight, selectedSeats, setValue]);

  if (isLoading) {
    return <LoadingScreen message="Loading flight availability..." />;
  }

  if (isError || !flight) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card className="flex items-start gap-3 border-rose-200 bg-rose-50/70 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Flight unavailable</h1>
            <p className="mt-1 text-sm">
              We could not load this flight for booking.
            </p>
          </div>
        </Card>
        <Link
          to="/flights"
          className="inline-flex items-center gap-2 text-sm font-medium text-sky-600 hover:text-sky-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const isDepartedInPast = new Date(flight.departure_time).getTime() <= Date.now();
  const isBookable =
    flight.available_seats > 0 &&
    !NON_BOOKABLE_STATUSES.has(flight.flight_status) &&
    !isDepartedInPast;

  const onSubmit = async (values: BookingFormValues) => {
    const booking = await createMutation.mutateAsync({
      flight: flight.id,
      seats: values.seats,
    });
    navigate(`/bookings/${booking.id}/payment`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        to={`/flights/${flight.id}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Flight Details
      </Link>

      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-slate-900">
          Reserve Seats &amp; Checkout
        </h1>
        <p className="text-sm text-slate-600">
          Select how many seats to reserve. Seats are held atomically while you complete simulated payment.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
                <Plane className="h-3.5 w-3.5" />
                {flight.flight_number}
              </span>
              <span className="font-semibold text-slate-900">
                {flight.airline}
              </span>
            </div>
            <FlightStatusBadge status={flight.flight_status} />
          </div>

          <div className="my-5 grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">From</p>
              <p className="font-bold text-slate-900">
                {flight.origin_iata} &mdash; {flight.origin}
              </p>
              <p className="text-xs text-slate-500">
                {formatDateTime(flight.departure_time)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase text-slate-500">To</p>
              <p className="font-bold text-slate-900">
                {flight.destination_iata} &mdash; {flight.destination}
              </p>
              <p className="text-xs text-slate-500">
                {formatDateTime(flight.arrival_time)}
              </p>
            </div>
          </div>

          {!isBookable ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              This flight is currently not open for new bookings (
              {flight.available_seats === 0
                ? "sold out"
                : isDepartedInPast
                  ? "already departed"
                  : flight.flight_status.toLowerCase()}
              ).
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
              <Controller
                control={control}
                name="seats"
                render={({ field }) => (
                  <SeatSelector
                    value={Number(field.value) || 1}
                    maxSeats={flight.available_seats}
                    disabled={createMutation.isPending}
                    error={errors.seats?.message}
                    onChange={field.onChange}
                  />
                )}
              />

              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Your seat availability and final total price are locked and calculated securely on the server.
                </span>
              </div>

              <Button
                type="submit"
                size="lg"
                isLoading={createMutation.isPending}
                className="w-full sm:w-auto"
              >
                Reserve Seats &amp; Continue to Payment
              </Button>
            </form>
          )}
        </Card>

        <div>
          <PriceSummaryCard
            flightNumber={flight.flight_number}
            airline={flight.airline}
            originIata={flight.origin_iata}
            destinationIata={flight.destination_iata}
            departureTime={flight.departure_time}
            seats={selectedSeats}
            unitPrice={flight.ticket_price}
          />
        </div>
      </div>
    </div>
  );
}

