import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">
            {editingFlight ? `Edit Flight ${editingFlight.flight_number}` : "Add New Flight"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 p-6" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Flight Number"
              placeholder="AI101"
              error={errors.flight_number?.message}
              {...register("flight_number")}
            />
            <Input
              label="Airline Name"
              placeholder="Air India"
              error={errors.airline?.message}
              {...register("airline")}
            />
            <Input
              label="Airline IATA (optional)"
              placeholder="AI"
              error={errors.airline_iata?.message}
              {...register("airline_iata")}
            />
            <Input
              label="Flight IATA (optional)"
              placeholder="AI101"
              error={errors.flight_iata?.message}
              {...register("flight_iata")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Origin Airport"
              placeholder="Cochin International Airport"
              error={errors.origin?.message}
              {...register("origin")}
            />
            <Input
              label="Origin IATA"
              placeholder="COK"
              error={errors.origin_iata?.message}
              {...register("origin_iata")}
            />
            <Input
              label="Destination Airport"
              placeholder="Indira Gandhi International Airport"
              error={errors.destination?.message}
              {...register("destination")}
            />
            <Input
              label="Destination IATA"
              placeholder="DEL"
              error={errors.destination_iata?.message}
              {...register("destination_iata")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Departure Date & Time"
              type="datetime-local"
              error={errors.departure_time?.message}
              {...register("departure_time")}
            />
            <Input
              label="Arrival Date & Time"
              type="datetime-local"
              error={errors.arrival_time?.message}
              {...register("arrival_time")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Price (USD)"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="145.00"
              error={errors.ticket_price?.message}
              {...register("ticket_price")}
            />
            <Input
              label="Total Seats"
              type="number"
              min="1"
              error={errors.total_seats?.message}
              {...register("total_seats")}
            />
            <Input
              label="Available Seats"
              type="number"
              min="0"
              error={errors.available_seats?.message}
              {...register("available_seats")}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="flight_status"
                className="block text-sm font-medium text-slate-700"
              >
                Status
              </label>
              <select
                id="flight_status"
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                {...register("flight_status")}
              >
                {FLIGHT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace("_", " ")}
                  </option>
                ))}
              </select>
              {errors.flight_status?.message && (
                <p className="text-xs text-rose-600">{errors.flight_status.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              {editingFlight ? "Save Changes" : "Create Flight"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

