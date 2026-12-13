import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import type {
  AdminFlight,
  AdminFlightPayload,
  FlightStatus,
} from "@/features/flights/types/flight.types";
import { parseApiError } from "@/utils/apiError";
import { toDateTimeLocalInput } from "@/utils/formatters";

const FLIGHT_STATUSES: FlightStatus[] = [
  "SCHEDULED",
  "ON_TIME",
  "DELAYED",
  "BOARDING",
  "DEPARTED",
  "LANDED",
  "CANCELLED",
];

const iataOptionalSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^[A-Za-z0-9]{2,8}$/.test(v),
    "Must be 2-8 alphanumeric characters.",
  );

const iataRequiredSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{2,8}$/, "Must be 2-8 alphanumeric characters.");

const flightFormSchema = z
  .object({
    flight_number: z.string().trim().min(2, "Flight number is required."),
    airline: z.string().trim().min(2, "Airline name is required."),
    airline_iata: iataOptionalSchema,
    flight_iata: iataOptionalSchema,
    origin: z.string().trim().min(2, "Origin airport is required."),
    origin_iata: iataRequiredSchema,
    destination: z.string().trim().min(2, "Destination airport is required."),
    destination_iata: iataRequiredSchema,
    departure_time: z.string().min(1, "Departure time is required."),
    arrival_time: z.string().min(1, "Arrival time is required."),
    ticket_price: z
      .string()
      .trim()
      .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
        message: "Ticket price must be greater than 0.",
      }),
    total_seats: z.coerce
      .number()
      .int("Must be a whole number.")
      .min(1, "Total seats must be at least 1."),
    available_seats: z.coerce
      .number()
      .int("Must be a whole number.")
      .min(0, "Available seats cannot be negative."),
    flight_status: z.enum([
      "SCHEDULED",
      "ON_TIME",
      "DELAYED",
      "BOARDING",
      "DEPARTED",
      "LANDED",
      "CANCELLED",
    ]),
  })
  .refine(
    (data) =>
      data.origin_iata.trim().toUpperCase() !==
      data.destination_iata.trim().toUpperCase(),
    {
      message: "Destination IATA must differ from Origin IATA.",
      path: ["destination_iata"],
    },
  )
  .refine(
    (data) => new Date(data.arrival_time) > new Date(data.departure_time),
    {
      message: "Arrival time must be after departure time.",
      path: ["arrival_time"],
    },
  )
  .refine((data) => data.available_seats <= data.total_seats, {
    message: "Available seats cannot exceed total seats.",
    path: ["available_seats"],
  });

type FlightFormValues = z.infer<typeof flightFormSchema>;

interface FlightFormModalProps {
  isOpen: boolean;
  editingFlight: AdminFlight | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: AdminFlightPayload) => Promise<void>;
}

function getFieldClassName(hasError?: string): string {
  return `block w-full rounded-xl border bg-[#FAFBFB] px-3.5 py-2 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
    hasError
      ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
      : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
  }`;
}

export function FlightFormModal({
  isOpen,
  editingFlight,
  isSubmitting,
  onClose,
  onSubmit,
}: FlightFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FlightFormValues>({
    resolver: zodResolver(flightFormSchema),
    defaultValues: {
      flight_number: "",
      airline: "",
      airline_iata: "",
      flight_iata: "",
      origin: "",
      origin_iata: "",
      destination: "",
      destination_iata: "",
      departure_time: "",
      arrival_time: "",
      ticket_price: "",
      total_seats: 180,
      available_seats: 180,
      flight_status: "SCHEDULED",
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingFlight) {
      reset({
        flight_number: editingFlight.flight_number,
        airline: editingFlight.airline,
        airline_iata: editingFlight.airline_iata,
        flight_iata: editingFlight.flight_iata,
        origin: editingFlight.origin,
        origin_iata: editingFlight.origin_iata,
        destination: editingFlight.destination,
        destination_iata: editingFlight.destination_iata,
        departure_time: toDateTimeLocalInput(editingFlight.departure_time),
        arrival_time: toDateTimeLocalInput(editingFlight.arrival_time),
        ticket_price: editingFlight.ticket_price,
        total_seats: editingFlight.total_seats,
        available_seats: editingFlight.available_seats,
        flight_status: editingFlight.flight_status,
      });
    } else {
      reset({
        flight_number: "",
        airline: "",
        airline_iata: "",
        flight_iata: "",
        origin: "",
        origin_iata: "",
        destination: "",
        destination_iata: "",
        departure_time: "",
        arrival_time: "",
        ticket_price: "",
        total_seats: 180,
        available_seats: 180,
        flight_status: "SCHEDULED",
      });
    }
  }, [isOpen, editingFlight, reset]);

  if (!isOpen) return null;

  const handleFormSubmit = async (values: FlightFormValues) => {
    const payload: AdminFlightPayload = {
      flight_number: values.flight_number.trim().toUpperCase(),
      airline: values.airline.trim(),
      airline_iata: values.airline_iata.trim().toUpperCase(),
      flight_iata: values.flight_iata.trim().toUpperCase(),
      origin: values.origin.trim(),
      origin_iata: values.origin_iata.trim().toUpperCase(),
      destination: values.destination.trim(),
      destination_iata: values.destination_iata.trim().toUpperCase(),
      departure_time: new Date(values.departure_time).toISOString(),
      arrival_time: new Date(values.arrival_time).toISOString(),
      ticket_price: Number(values.ticket_price).toFixed(2),
      total_seats: values.total_seats,
      available_seats: values.available_seats,
      flight_status: values.flight_status,
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      const parsed = parseApiError(err, "Validation failed.");
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        if (field in values) {
          setError(field as keyof FlightFormValues, { message });
        }
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flight-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-5">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Flight Inventory Editor
            </span>
            <h2
              id="flight-form-title"
              className="font-serif-display text-2xl font-semibold text-[#1E2C35]"
            >
              {editingFlight
                ? `Edit Flight ${editingFlight.flight_number}`
                : "Add New Flight"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full border border-[#D5E0E6] bg-white p-1.5 text-[#5E717D] transition hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="space-y-6 p-4 sm:p-6"
          noValidate
        >
          {/* Section 1: Carrier & Identifiers */}
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Carrier &amp; Flight Identifiers
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Flight Number
                </label>
                <input
                  placeholder="AI101"
                  className={getFieldClassName(errors.flight_number?.message)}
                  {...register("flight_number")}
                />
                {errors.flight_number?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.flight_number.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Airline Name
                </label>
                <input
                  placeholder="Air India"
                  className={getFieldClassName(errors.airline?.message)}
                  {...register("airline")}
                />
                {errors.airline?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.airline.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Airline IATA (optional)
                </label>
                <input
                  placeholder="AI"
                  className={getFieldClassName(errors.airline_iata?.message)}
                  {...register("airline_iata")}
                />
                {errors.airline_iata?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.airline_iata.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Flight IATA (optional)
                </label>
                <input
                  placeholder="AI101"
                  className={getFieldClassName(errors.flight_iata?.message)}
                  {...register("flight_iata")}
                />
                {errors.flight_iata?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.flight_iata.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Route & Airports */}
          <div className="space-y-3 border-t border-[#E6EDF1] pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Route &amp; Airports
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Origin Airport
                </label>
                <input
                  placeholder="Cochin International Airport"
                  className={getFieldClassName(errors.origin?.message)}
                  {...register("origin")}
                />
                {errors.origin?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.origin.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Origin IATA
                </label>
                <input
                  placeholder="COK"
                  className={getFieldClassName(errors.origin_iata?.message)}
                  {...register("origin_iata")}
                />
                {errors.origin_iata?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.origin_iata.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Destination Airport
                </label>
                <input
                  placeholder="Indira Gandhi International Airport"
                  className={getFieldClassName(errors.destination?.message)}
                  {...register("destination")}
                />
                {errors.destination?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.destination.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Destination IATA
                </label>
                <input
                  placeholder="DEL"
                  className={getFieldClassName(errors.destination_iata?.message)}
                  {...register("destination_iata")}
                />
                {errors.destination_iata?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.destination_iata.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Schedule, Capacity & Status */}
          <div className="space-y-3 border-t border-[#E6EDF1] pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Schedule, Pricing &amp; Capacity
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Departure Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  className={getFieldClassName(errors.departure_time?.message)}
                  {...register("departure_time")}
                />
                {errors.departure_time?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.departure_time.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Arrival Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  className={getFieldClassName(errors.arrival_time?.message)}
                  {...register("arrival_time")}
                />
                {errors.arrival_time?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.arrival_time.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Price (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="145.00"
                  className={getFieldClassName(errors.ticket_price?.message)}
                  {...register("ticket_price")}
                />
                {errors.ticket_price?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.ticket_price.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Total Seats
                </label>
                <input
                  type="number"
                  min="1"
                  className={getFieldClassName(errors.total_seats?.message)}
                  {...register("total_seats")}
                />
                {errors.total_seats?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.total_seats.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#4D616E]">
                  Available Seats
                </label>
                <input
                  type="number"
                  min="0"
                  className={getFieldClassName(errors.available_seats?.message)}
                  {...register("available_seats")}
                />
                {errors.available_seats?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.available_seats.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="flight_status"
                  className="block text-xs font-medium text-[#4D616E]"
                >
                  Status
                </label>
                <select
                  id="flight_status"
                  className={getFieldClassName(errors.flight_status?.message)}
                  {...register("flight_status")}
                >
                  {FLIGHT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st.replace("_", " ")}
                    </option>
                  ))}
                </select>
                {errors.flight_status?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.flight_status.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#E6EDF1] pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="w-full rounded-full px-6 sm:w-auto"
              isLoading={isSubmitting}
            >
              {editingFlight ? "Save Changes" : "Create Flight"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
