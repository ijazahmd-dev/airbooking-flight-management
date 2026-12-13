import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Clock,
  Luggage,
  Plane,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { FlightStatusBadge } from "@/features/flights/components/FlightStatusBadge";
import { useFlightDetail } from "@/features/flights/hooks/useFlights";
import {
  formatDateShort,
  formatDateTime,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import { BookingStepIndicator } from "../components/BookingStepIndicator";
import { PriceSummaryCard } from "../components/PriceSummaryCard";
import { SeatSelector } from "../components/SeatSelector";
import { useCreateBookingMutation } from "../hooks/useBookings";
import {
  saveBookingCheckoutDraft,
  type SeatPreference,
} from "../utils/bookingCheckoutSession";

const NON_BOOKABLE_STATUSES = new Set(["CANCELLED", "DEPARTED", "LANDED"]);

const SEAT_PREFERENCE_OPTIONS: Array<{
  value: SeatPreference;
  label: string;
  hint: string;
}> = [
  { value: "ANY", label: "Standard Best Fit", hint: "Adjacent allocation" },
  { value: "WINDOW", label: "Window Preference", hint: "Subject to availability" },
  { value: "AISLE", label: "Aisle Preference", hint: "Easy cabin access" },
];

export function BookFlightPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: flight, isLoading, isError } = useFlightDetail(id, true);
  const createMutation = useCreateBookingMutation();

  const maxSeats = flight?.available_seats ?? 1;
  const bookingSchema = useMemo(
    () =>
      z.object({
        seats: z.coerce
          .number()
          .int("Seats must be a whole number.")
          .min(1, "Select at least 1 seat.")
          .max(Math.max(1, maxSeats), `Only ${maxSeats} seat(s) available.`),
      }),
    [maxSeats],
  );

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
  const leadTravelerDefault = user
    ? `${user.first_name} ${user.last_name}`.trim()
    : "";

  const [passengerNames, setPassengerNames] = useState<string[]>(() =>
    leadTravelerDefault ? [leadTravelerDefault] : [""],
  );
  const [contactPhone, setContactPhone] = useState("");
  const [seatPreference, setSeatPreference] = useState<SeatPreference>("ANY");

  useEffect(() => {
    if (leadTravelerDefault) {
      setPassengerNames((prev) => {
        if (prev.length === 0 || !prev[0]) {
          const next = [...prev];
          next[0] = leadTravelerDefault;
          return next;
        }
        return prev;
      });
    }
  }, [leadTravelerDefault]);

  useEffect(() => {
    if (
      flight &&
      selectedSeats > flight.available_seats &&
      flight.available_seats > 0
    ) {
      setValue("seats", flight.available_seats);
    }
  }, [flight, selectedSeats, setValue]);

  const visiblePassengerCount = Math.min(Math.max(1, selectedSeats), 6);

  if (isLoading) {
    return <LoadingScreen message="Loading flight availability..." />;
  }

  if (isError || !flight) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h1 className="text-base font-semibold">Flight unavailable</h1>
            <p className="mt-1 text-sm">
              We could not load this flight for booking.
            </p>
          </div>
        </div>
        <Link
          to="/flights"
          className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] hover:bg-[#EEF2F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Flight Search
        </Link>
      </div>
    );
  }

  const isDepartedInPast =
    new Date(flight.departure_time).getTime() <= Date.now();
  const isBookable =
    flight.available_seats > 0 &&
    !NON_BOOKABLE_STATUSES.has(flight.flight_status) &&
    !isDepartedInPast;

  const onSubmit = async (values: BookingFormValues) => {
    const booking = await createMutation.mutateAsync({
      flight: flight.id,
      seats: values.seats,
    });

    const sanitizedPassengers = Array.from(
      { length: Math.min(values.seats, 6) },
      (_, index) =>
        passengerNames[index]?.trim() ||
        (index === 0 && leadTravelerDefault
          ? leadTravelerDefault
          : `Traveler ${index + 1}`),
    );

    saveBookingCheckoutDraft(booking.id, {
      passengers: sanitizedPassengers,
      contactPhone: contactPhone.trim(),
      seatPreference,
    });

    navigate(`/bookings/${booking.id}/payment`, { replace: true });
  };

  const preferenceLabel =
    SEAT_PREFERENCE_OPTIONS.find((item) => item.value === seatPreference)?.label ??
    "Standard Best Fit";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/flights/${flight.id}`}
          className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Flight Details
        </Link>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Atomic Seat Lock Checkout
        </span>
      </div>

      <BookingStepIndicator currentStep={1} />

      <div className="space-y-1">
        <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
          Reserve Seats &amp; Checkout
        </h1>
        <p className="text-sm text-[#506573]">
          Confirm your itinerary, traveler manifest, and seat count before completing checkout.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Selected Flight Itinerary & Fare Entitlements */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D5E0E6] bg-white text-xs font-bold tracking-wider text-[#334856]">
                  {flight.airline_iata || "AB"}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1E2C35]">
                      {flight.airline}
                    </span>
                    <span className="rounded-full border border-[#D5E0E6] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#334856]">
                      {flight.flight_number}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E808C]">
                    Economy Standard &bull; Direct Flight
                  </p>
                </div>
              </div>
              <FlightStatusBadge status={flight.flight_status} />
            </div>

            <div className="space-y-5 p-4 sm:p-6">
              <div className="grid gap-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:grid-cols-3 sm:items-center sm:p-5">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                    Departure
                  </p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#1E2C35]">
                    {flight.origin_iata} &bull; {formatTimeShort(flight.departure_time)}
                  </p>
                  <p className="truncate text-xs text-[#506573]">
                    {flight.origin}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                    {formatDateTime(flight.departure_time)}
                  </p>
                </div>

                <div className="flex flex-col items-start sm:items-center">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2F4] px-2.5 py-0.5 text-[11px] font-medium text-[#4B616E]">
                    <Clock className="h-3 w-3 text-[#5C7A8C]" />
                    {formatFlightDuration(flight.duration_minutes)}
                  </span>
                  <div className="my-2 flex w-full max-w-[140px] items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#9CB5C4]" />
                    <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                    <Plane className="h-3.5 w-3.5 text-[#334856]" />
                    <span className="h-px flex-1 border-t border-dashed border-[#9CB5C4]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-[#6E808C]">
                    {formatDateShort(flight.departure_time)}
                  </span>
                </div>

                <div className="min-w-0 sm:text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C7A8C]">
                    Arrival
                  </p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums text-[#1E2C35]">
                    {flight.destination_iata} &bull; {formatTimeShort(flight.arrival_time)}
                  </p>
                  <p className="truncate text-xs text-[#506573]">
                    {flight.destination}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#7C9BAE]">
                    {formatDateTime(flight.arrival_time)}
                  </p>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#4D616E]">
                  <Briefcase className="h-4 w-4 shrink-0 text-[#5C7A8C]" />
                  <div>
                    <p className="font-semibold text-[#1E2C35]">7 kg Carry-on</p>
                    <p className="text-[11px] text-[#6E808C]">1 cabin bag included</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#4D616E]">
                  <Luggage className="h-4 w-4 shrink-0 text-[#5C7A8C]" />
                  <div>
                    <p className="font-semibold text-[#1E2C35]">23 kg Checked</p>
                    <p className="text-[11px] text-[#6E808C]">Standard hold bag</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#4D616E]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#5C7A8C]" />
                  <div>
                    <p className="font-semibold text-[#1E2C35]">15-Min Hold</p>
                    <p className="text-[11px] text-[#6E808C]">Price locked on submit</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Seat Count & Traveler Manifest Form */}
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-[#1E2C35]">
                Seats &amp; Passenger Details
              </h2>
              <p className="mt-0.5 text-xs text-[#5E717D]">
                Reserves seats atomically on the server and prepares your electronic boarding pass.
              </p>
            </div>

            <div className="p-4 sm:p-6">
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
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-6"
                  noValidate
                >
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

                  {user && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3 text-xs text-[#506573]">
                      <span className="inline-flex items-center gap-2 font-medium text-[#1E2C35]">
                        <UserCheck className="h-4 w-4 text-[#5C7A8C]" />
                        Booking under account: {user.first_name} {user.last_name}
                      </span>
                      <span className="break-all text-[#6E808C]">{user.email}</span>
                    </div>
                  )}

                  {/* Traveler Manifest & Contact Info (E-ticket enrichment) */}
                  <div className="space-y-4 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#506573]">
                          Traveler Manifest
                        </p>
                        <p className="mt-0.5 text-xs text-[#6E808C]">
                          Used to personalize your e-ticket receipt. Match government-issued photo ID.
                        </p>
                      </div>
                      {selectedSeats > 6 && (
                        <span className="text-[11px] text-[#6E808C]">
                          Showing primary 6 of {selectedSeats} seats
                        </span>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {Array.from({ length: visiblePassengerCount }, (_, index) => {
                        const value = passengerNames[index] ?? "";
                        return (
                          <div key={index}>
                            <label
                              htmlFor={`passenger-name-${index}`}
                              className="mb-1 block text-xs font-medium text-[#4D616E]"
                            >
                              {index === 0
                                ? "Lead Passenger Full Name"
                                : `Passenger ${index + 1} Full Name`}
                            </label>
                            <input
                              id={`passenger-name-${index}`}
                              type="text"
                              value={value}
                              disabled={createMutation.isPending}
                              placeholder={`Traveler ${index + 1} full name`}
                              onChange={(e) => {
                                const updated = [...passengerNames];
                                updated[index] = e.target.value;
                                setPassengerNames(updated);
                              }}
                              className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid gap-4 border-t border-[#E6EDF1] pt-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="checkout-contact-phone"
                          className="mb-1 block text-xs font-medium text-[#4D616E]"
                        >
                          Mobile Contact (Optional SMS Updates)
                        </label>
                        <input
                          id="checkout-contact-phone"
                          type="tel"
                          value={contactPhone}
                          disabled={createMutation.isPending}
                          placeholder="+91 98765 43210"
                          onChange={(e) => setContactPhone(e.target.value)}
                          className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
                        />
                      </div>

                      <div>
                        <span className="mb-1 block text-xs font-medium text-[#4D616E]">
                          Cabin Seat Request
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {SEAT_PREFERENCE_OPTIONS.map((opt) => {
                            const active = seatPreference === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={createMutation.isPending}
                                onClick={() => setSeatPreference(opt.value)}
                                className={`rounded-xl border px-2 py-2 text-center text-[11px] font-medium transition-colors ${
                                  active
                                    ? "border-[#334856] bg-[#334856] text-white"
                                    : "border-[#D5E0E6] bg-white text-[#4D616E] hover:bg-[#EEF2F4]"
                                }`}
                              >
                                {opt.value === "ANY"
                                  ? "Any"
                                  : opt.value === "WINDOW"
                                    ? "Window"
                                    : "Aisle"}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5 text-xs text-[#506573]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>
                        Your seat availability and final total price are locked and calculated securely on the server.
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3.5 text-xs text-[#506573]">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7A8C]" />
                      <span>
                        Unpaid reservations are held for 15 minutes before automatic seat release.
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] pt-4">
                    <p className="text-xs text-[#6E808C]">
                      Next: Enter payment details on the simulated secure gateway.
                    </p>
                    <Button
                      type="submit"
                      size="lg"
                      isLoading={createMutation.isPending}
                      className="w-full rounded-full sm:w-auto sm:px-7"
                    >
                      Reserve Seats &amp; Continue to Payment
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>

        <div className="min-w-0 lg:sticky lg:top-24">
          <PriceSummaryCard
            flightNumber={flight.flight_number}
            airline={flight.airline}
            originIata={flight.origin_iata}
            destinationIata={flight.destination_iata}
            departureTime={flight.departure_time}
            seats={selectedSeats}
            unitPrice={flight.ticket_price}
            seatPreferenceLabel={preferenceLabel}
          />
        </div>
      </div>
    </div>
  );
}
