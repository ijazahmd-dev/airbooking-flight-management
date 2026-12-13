import {
  AlertCircle,
  ArrowLeftRight,
  Calendar,
  Compass,
  MapPin,
  Plane,
  PlaneTakeoff,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { parseApiError } from "@/utils/apiError";
import { FlightCard } from "../components/FlightCard";
import { FlightSuggestionInput } from "../components/FlightSuggestionInput";
import { useSearchFlights } from "../hooks/useFlights";
import type {
  FlightOrdering,
  FlightSearchParams,
  FlightStatus,
} from "../types/flight.types";

const INITIAL_FORM_STATE: FlightSearchParams = {
  origin: "",
  destination: "",
  departure_date: "",
  min_price: "",
  max_price: "",
  airline: "",
  status: "",
  ordering: "departure_time",
  page: 1,
  page_size: 10,
};

const PUBLIC_STATUS_OPTIONS: Array<Exclude<FlightStatus, "CANCELLED">> = [
  "SCHEDULED",
  "ON_TIME",
  "DELAYED",
  "BOARDING",
  "DEPARTED",
  "LANDED",
];

const QUICK_CORRIDORS = [
  { origin: "COK", destination: "DEL" },
  { origin: "BOM", destination: "DEL" },
  { origin: "COK", destination: "DXB" },
  { origin: "DEL", destination: "LHR" },
];

function readParamsFromSearchParams(searchParams: URLSearchParams): FlightSearchParams {
  return {
    ...INITIAL_FORM_STATE,
    origin: searchParams.get("origin") || "",
    destination: searchParams.get("destination") || "",
    departure_date: searchParams.get("departure_date") || "",
    airline: searchParams.get("airline") || "",
    min_price: searchParams.get("min_price") || "",
    max_price: searchParams.get("max_price") || "",
    status: (searchParams.get("status") as FlightSearchParams["status"]) || "",
    ordering:
      (searchParams.get("ordering") as FlightOrdering) || "departure_time",
  };
}

export function FlightSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState<FlightSearchParams>(() =>
    readParamsFromSearchParams(searchParams),
  );
  const [appliedParams, setAppliedParams] = useState<FlightSearchParams>(() =>
    readParamsFromSearchParams(searchParams),
  );

  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    const nextFromUrl = readParamsFromSearchParams(searchParams);
    setDraft(nextFromUrl);
    setAppliedParams(nextFromUrl);
  }, [searchParamsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading, isFetching, isError, error } =
    useSearchFlights(appliedParams);

  const syncUrlParams = (next: FlightSearchParams) => {
    const nextUrlParams = new URLSearchParams();
    if (next.origin?.trim()) nextUrlParams.set("origin", next.origin.trim());
    if (next.destination?.trim())
      nextUrlParams.set("destination", next.destination.trim());
    if (next.departure_date)
      nextUrlParams.set("departure_date", next.departure_date);
    if (next.airline?.trim()) nextUrlParams.set("airline", next.airline.trim());
    if (next.min_price?.trim())
      nextUrlParams.set("min_price", next.min_price.trim());
    if (next.max_price?.trim())
      nextUrlParams.set("max_price", next.max_price.trim());
    if (next.status) nextUrlParams.set("status", next.status);
    if (next.ordering && next.ordering !== "departure_time")
      nextUrlParams.set("ordering", next.ordering);
    setSearchParams(nextUrlParams, { replace: true });
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const next = { ...draft, page: 1 };
    setAppliedParams(next);
    syncUrlParams(next);
  };

  const handleReset = () => {
    setDraft(INITIAL_FORM_STATE);
    setAppliedParams(INITIAL_FORM_STATE);
    setSearchParams({}, { replace: true });
  };

  const handleSwapAirports = () => {
    setDraft((prev) => ({
      ...prev,
      origin: prev.destination || "",
      destination: prev.origin || "",
    }));
  };

  const handleCorridorSelect = (origin: string, destination: string) => {
    const next = { ...draft, origin, destination, page: 1 };
    setDraft(next);
    setAppliedParams(next);
    syncUrlParams(next);
  };

  const handleOrderingChange = (ordering: FlightOrdering) => {
    setDraft((prev) => ({ ...prev, ordering }));
    setAppliedParams((prev) => ({ ...prev, ordering, page: 1 }));
  };

  const page = appliedParams.page || 1;
  const pageSize = appliedParams.page_size || 10;
  const totalPages = data ? Math.max(1, Math.ceil(data.count / pageSize)) : 1;
  const parsedError = isError
    ? parseApiError(error, "Unable to load flights. Check your search filters.")
    : null;

  return (
    <div className="space-y-8">
      {/* Classic Misty Header & Integrated Filter Studio */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-sm shadow-[#5C7A8C]/10">
        <div className="relative isolate border-b border-[#DCE5EA] px-6 py-8 sm:px-8">
          <img
            src="/images/hero-mist.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover object-right opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(105deg, rgba(246,248,249,0.96) 0%, rgba(232,240,244,0.88) 55%, rgba(124,155,174,0.32) 100%)",
            }}
          />

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/75 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#334856] backdrop-blur-md">
                <Plane className="h-3 w-3 text-[#5C7A8C]" />
                Global Flight Search
              </span>
              <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
                Find Your Departure
              </h1>
              <p className="max-w-2xl text-sm text-[#4D616E]">
                Search worldwide airports and airlines with live suggestions,
                filter across upcoming dates and fares, and view real-time
                AirLabs schedule updates.
              </p>
            </div>

            {data && (
              <div className="rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 text-right backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                  Available Matches
                </p>
                <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
                  {data.count} {data.count === 1 ? "Flight" : "Flights"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Frosted Search & Filter Studio */}
        <form onSubmit={handleSearch} className="space-y-5 bg-[#FAFBFB] p-4 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-3">
              <FlightSuggestionInput
                id="search-origin"
                label="Origin"
                type="airport"
                value={draft.origin || ""}
                onChange={(origin) => setDraft((prev) => ({ ...prev, origin }))}
                placeholder="Type city or IATA (e.g. Kochi)"
                icon={<MapPin className="h-3.5 w-3.5 text-[#5C7A8C]" />}
              />
            </div>

            <div className="flex justify-center sm:col-span-2 lg:col-span-1 lg:pb-1">
              <button
                type="button"
                onClick={handleSwapAirports}
                title="Swap origin and destination"
                aria-label="Swap origin and destination"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D5E0E6] bg-white text-[#5C7A8C] transition hover:border-[#7C9BAE] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>

            <div className="lg:col-span-3">
              <FlightSuggestionInput
                id="search-destination"
                label="Destination"
                type="airport"
                value={draft.destination || ""}
                onChange={(destination) =>
                  setDraft((prev) => ({ ...prev, destination }))
                }
                placeholder="Type city or IATA (e.g. Delhi)"
                icon={<Compass className="h-3.5 w-3.5 text-[#5C7A8C]" />}
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="search-departure-date"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#5C7A8C]" />
                Departure Date
              </label>
              <input
                id="search-departure-date"
                type="date"
                value={draft.departure_date || ""}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    departure_date: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3 py-2.5 text-sm text-[#1E2C35] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <FlightSuggestionInput
                id="search-airline"
                label="Airline"
                type="airline"
                value={draft.airline || ""}
                onChange={(airline) =>
                  setDraft((prev) => ({ ...prev, airline }))
                }
                placeholder="Airline or flight # (e.g. Air India, 6E6922)"
                icon={<Plane className="h-3.5 w-3.5 text-[#5C7A8C]" />}
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-[#E6EDF1] pt-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 lg:items-end">
            <div className="space-y-1.5">
              <label
                htmlFor="search-min-price"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                Min Price (USD)
              </label>
              <input
                id="search-min-price"
                type="number"
                min="0"
                step="0.01"
                value={draft.min_price || ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, min_price: e.target.value }))
                }
                placeholder="0"
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#8B9CA7] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-max-price"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                Max Price (USD)
              </label>
              <input
                id="search-max-price"
                type="number"
                min="0"
                step="0.01"
                value={draft.max_price || ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, max_price: e.target.value }))
                }
                placeholder="Any"
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#8B9CA7] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-status"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                Status
              </label>
              <select
                id="search-status"
                value={draft.status || ""}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    status: e.target.value as FlightSearchParams["status"],
                  }))
                }
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
              >
                <option value="">All Active Statuses</option>
                {PUBLIC_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-ordering"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
              >
                <SlidersHorizontal className="h-3 w-3 text-[#5C7A8C]" />
                Sort By
              </label>
              <select
                id="search-ordering"
                value={draft.ordering || "departure_time"}
                onChange={(e) =>
                  handleOrderingChange(e.target.value as FlightOrdering)
                }
                className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3.5 py-2.5 text-sm text-[#1E2C35] transition focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
              >
                <option value="departure_time">Earliest Departure</option>
                <option value="-departure_time">Latest Departure</option>
                <option value="ticket_price">Lowest Price</option>
                <option value="-ticket_price">Highest Price</option>
                <option value="-available_seats">Most Available Seats</option>
              </select>
            </div>

            <div className="flex gap-2">
              <Button
                type="submit"
                className="flex-1 rounded-xl py-2.5"
                isLoading={isFetching}
              >
                <Search className="h-4 w-4" />
                Search
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleReset}
                title="Reset filters"
                className="rounded-xl px-3.5 py-2.5"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#E6EDF1] pt-3.5 text-xs">
            <span className="font-medium text-[#5E717D]">Quick corridors:</span>
            {QUICK_CORRIDORS.map((corridor) => (
              <button
                key={`${corridor.origin}-${corridor.destination}`}
                type="button"
                onClick={() =>
                  handleCorridorSelect(corridor.origin, corridor.destination)
                }
                className="rounded-full border border-[#D5E0E6] bg-white px-3 py-1 text-xs font-medium text-[#334856] transition hover:border-[#7C9BAE] hover:bg-[#EEF2F4]"
              >
                {corridor.origin} → {corridor.destination}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* Results Area */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-2xl border border-[#DCE5EA] bg-white/80 p-6"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load search results</p>
            <p className="mt-0.5 text-xs">{parsedError?.message}</p>
          </div>
        </div>
      ) : !data || data.results.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-3xl border border-[#D5E0E6] bg-white p-14 text-center shadow-xs">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2F4] text-[#5C7A8C]">
            <PlaneTakeoff className="h-6 w-6" />
          </span>
          <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
            No matching flights found
          </p>
          <p className="max-w-md text-xs leading-relaxed text-[#5E717D]">
            Try selecting an airport suggestion from the Origin or Destination
            fields, or adjust your date, airline, or price filters.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleReset}
            className="mt-2 rounded-full px-5"
          >
            Clear All Filters
          </Button>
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
              <span className="font-semibold text-[#1E2C35]">{data.count}</span>{" "}
              flights
            </span>
            {isFetching && (
              <span className="font-medium text-[#334856]">
                Refreshing live schedules...
              </span>
            )}
          </div>

          <div className="space-y-4">
            {data.results.map((flight) => (
              <FlightCard key={flight.id} flight={flight} />
            ))}
          </div>

          {data.count > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E0E6] bg-white px-4 py-3.5 text-xs text-[#5E717D] sm:px-5">
              <span>
                Page{" "}
                <strong className="font-semibold text-[#1E2C35]">{page}</strong>{" "}
                of{" "}
                <strong className="font-semibold text-[#1E2C35]">
                  {totalPages}
                </strong>
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full px-4"
                  disabled={!data.previous}
                  onClick={() =>
                    setAppliedParams((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page || 1) - 1),
                    }))
                  }
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="rounded-full px-4"
                  disabled={!data.next}
                  onClick={() =>
                    setAppliedParams((prev) => ({
                      ...prev,
                      page: (prev.page || 1) + 1,
                    }))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
