import { AlertCircle, PlaneTakeoff, RotateCcw, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { parseApiError } from "@/utils/apiError";
import { FlightCard } from "../components/FlightCard";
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

export function FlightSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialState: FlightSearchParams = {
    ...INITIAL_FORM_STATE,
    origin: searchParams.get("origin") || "",
    destination: searchParams.get("destination") || "",
    departure_date: searchParams.get("departure_date") || "",
  };
  const [draft, setDraft] = useState<FlightSearchParams>(initialState);
  const [appliedParams, setAppliedParams] =
    useState<FlightSearchParams>(initialState);

  const { data, isLoading, isFetching, isError, error } =
    useSearchFlights(appliedParams);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    setAppliedParams({ ...draft, page: 1 });
    const nextUrlParams = new URLSearchParams();
    if (draft.origin?.trim()) nextUrlParams.set("origin", draft.origin.trim());
    if (draft.destination?.trim())
      nextUrlParams.set("destination", draft.destination.trim());
    if (draft.departure_date)
      nextUrlParams.set("departure_date", draft.departure_date);
    setSearchParams(nextUrlParams, { replace: true });
  };

  const handleReset = () => {
    setDraft(INITIAL_FORM_STATE);
    setAppliedParams(INITIAL_FORM_STATE);
    setSearchParams({}, { replace: true });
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
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Search Flights
        </h1>
        <p className="text-sm text-slate-600">
          Browse scheduled routes across upcoming dates, filter by price or airline, and inspect real-time AirLabs flight status.
        </p>
      </div>

      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="search-origin"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Origin (IATA or Airport)
              </label>
              <input
                id="search-origin"
                type="text"
                value={draft.origin || ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, origin: e.target.value }))
                }
                placeholder="e.g. COK or Cochin"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-destination"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Destination (IATA or Airport)
              </label>
              <input
                id="search-destination"
                type="text"
                value={draft.destination || ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, destination: e.target.value }))
                }
                placeholder="e.g. DEL or Delhi"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-date"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Departure Date
              </label>
              <input
                id="search-date"
                type="date"
                value={draft.departure_date || ""}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    departure_date: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-airline"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Airline
              </label>
              <input
                id="search-airline"
                type="text"
                value={draft.airline || ""}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, airline: e.target.value }))
                }
                placeholder="e.g. Air India or AI"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
            <div className="space-y-1.5">
              <label
                htmlFor="search-min-price"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-max-price"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-status"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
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
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                <option value="">All Active Statuses</option>
                {PUBLIC_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="search-ordering"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Sort By
              </label>
              <select
                id="search-ordering"
                value={appliedParams.ordering || "departure_time"}
                onChange={(e) =>
                  handleOrderingChange(e.target.value as FlightOrdering)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
              >
                <option value="departure_time">Earliest Departure</option>
                <option value="-departure_time">Latest Departure</option>
                <option value="ticket_price">Lowest Price</option>
                <option value="-ticket_price">Highest Price</option>
                <option value="-available_seats">Most Available Seats</option>
              </select>
            </div>

            <div className="flex gap-2">
              <Button type="submit" className="flex-1" isLoading={isFetching}>
                <Search className="h-4 w-4" />
                Search
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleReset}
                title="Reset filters"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </form>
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
            <p className="font-semibold">Unable to load search results</p>
            <p className="mt-0.5 text-xs">{parsedError?.message}</p>
          </div>
        </Card>
      ) : !data || data.results.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 p-12 text-center">
          <PlaneTakeoff className="h-10 w-10 text-slate-300" />
          <p className="text-base font-semibold text-slate-900">
            No matching flights found
          </p>
          <p className="max-w-md text-xs text-slate-500">
            Try adjusting your origin, destination, departure date, or price filters.
          </p>
          <Button variant="secondary" size="sm" onClick={handleReset} className="mt-2">
            Clear All Filters
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing <span className="font-semibold text-slate-900">{data.results.length}</span> of{" "}
              <span className="font-semibold text-slate-900">{data.count}</span> flights
            </span>
            {isFetching && <span className="text-sky-600">Updating results...</span>}
          </div>

          <div className="space-y-4">
            {data.results.map((flight) => (
              <FlightCard key={flight.id} flight={flight} />
            ))}
          </div>

          {data.count > pageSize && (
            <Card className="flex items-center justify-between px-5 py-3 text-xs text-slate-600">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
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
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

