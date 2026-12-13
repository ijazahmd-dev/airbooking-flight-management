import {
  ArrowRight,
  Calendar,
  Compass,
  Lock,
  MapPin,
  Plane,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "@/features/auth/context/AuthContext";
import {
  formatCurrency,
  formatDateShort,
  formatFlightDuration,
  formatTimeShort,
} from "@/utils/formatters";
import { FlightStatusBadge } from "../components/FlightStatusBadge";
import { FlightSuggestionInput } from "../components/FlightSuggestionInput";
import { useSearchFlights } from "../hooks/useFlights";

const POPULAR_ROUTES = [
  {
    origin: "COK",
    destination: "DEL",
    title: "Kochi to Delhi",
    subtitle: "Capital Corridor",
    duration: "~3h 15m",
  },
  {
    origin: "BOM",
    destination: "DEL",
    title: "Mumbai to Delhi",
    subtitle: "Business Express",
    duration: "~2h 15m",
  },
  {
    origin: "COK",
    destination: "DXB",
    title: "Kochi to Dubai",
    subtitle: "Arabian Gulf Link",
    duration: "~4h 05m",
  },
  {
    origin: "DEL",
    destination: "LHR",
    title: "Delhi to London",
    subtitle: "Atlantic Long-Haul",
    duration: "~9h 20m",
  },
];

const PLATFORM_PILLARS = [
  {
    step: "01",
    title: "Admin-Verified Access",
    description:
      "Every traveler registration is reviewed before boarding access is granted, maintaining a trusted, curated reservation environment.",
  },
  {
    step: "02",
    title: "Atomic Seat Protection",
    description:
      "Row-level transactional locking reserves seats cleanly during checkout, with instant restoration if payment fails or a trip is cancelled.",
  },
  {
    step: "03",
    title: "Live AirLabs Telemetry",
    description:
      "Track real-time departures, terminals, gates, and delays sourced from AirLabs API v9 with transparent LIVE, CACHED, or DEMO attribution.",
  },
];

const RESERVATION_STEPS = [
  {
    number: "Step 01",
    title: "Search Routes & Dates",
    detail:
      "Filter by IATA airport codes, city names, airlines, fares, or any upcoming calendar date.",
  },
  {
    number: "Step 02",
    title: "Reserve & Confirm",
    detail:
      "Lock your seats with server-computed fares and complete simulated payment checkout.",
  },
  {
    number: "Step 03",
    title: "Manage & Track Live",
    detail:
      "Inspect your itinerary inside My Trips and monitor real-time gate and schedule updates.",
  },
];

export function HomePage() {
  const { isAuthenticated, isApproved, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [departureDate, setDepartureDate] = useState("");

  const { data: featuredFlights, isLoading: loadingFeatured } = useSearchFlights({
    page: 1,
    page_size: 4,
    ordering: "departure_time",
  });

  const spotlightFlight = featuredFlights?.results?.[0] ?? null;

  const handleQuickSearch = (event: FormEvent) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (origin.trim()) params.set("origin", origin.trim());
    if (destination.trim()) params.set("destination", destination.trim());
    if (departureDate) params.set("departure_date", departureDate);
    const queryString = params.toString();
    navigate(queryString ? `/flights?${queryString}` : "/flights");
  };

  const secondaryCta =
    isAuthenticated && isApproved
      ? {
          to: isAdmin ? "/admin/dashboard" : "/my-trips",
          label: isAdmin ? "Admin Console" : "My Trips",
        }
      : {
          to: "/login",
          label: "Sign In",
        };

  return (
    <div className="bg-[#F6F8F9] text-[#1E2C35]">
      {/* 1. Classic Minimalist Hero with Background Image, Editorial Split & Quick Search */}
      <section className="relative isolate overflow-hidden border-b border-[#D5E0E6]">
        <img
          src="/images/hero-mist.jpg"
          alt="Aircraft winglet over misty glacier mountain horizon at dawn"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-right"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            background:
              "linear-gradient(108deg, rgba(244,247,249,0.95) 0%, rgba(223,234,240,0.84) 48%, rgba(110,143,163,0.34) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-[#F6F8F9] to-transparent"
        />

        <div className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Editorial Headline & CTAs */}
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/65 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#334856] shadow-xs backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#5C7A8C]" />
                Classic Flight Reservations
              </div>

              <h1 className="font-serif-display text-3xl font-semibold leading-[1.08] tracking-tight text-[#1E2C35] sm:text-5xl lg:text-[3.5rem]">
                Quiet precision for every journey above the horizon.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#485C68] sm:text-lg">
                Thoughtfully crafted air travel booking—pairing live AirLabs
                route telemetry with concurrency-safe seat reservations and
                serene itinerary management.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/flights"
                  className="inline-flex items-center gap-2 rounded-full bg-[#334856] px-6 py-3 text-sm font-medium tracking-wide text-white shadow-sm transition hover:bg-[#273843]"
                >
                  Explore Flights
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  to={secondaryCta.to}
                  className="inline-flex items-center gap-2 rounded-full border border-[#9CB5C4]/80 bg-white/60 px-6 py-3 text-sm font-medium tracking-wide text-[#1E2C35] backdrop-blur-md transition hover:bg-white/90"
                >
                  {secondaryCta.label}
                </Link>

                {!isAuthenticated && (
                  <Link
                    to="/register"
                    className="px-3 py-2 text-sm font-medium text-[#334856] underline decoration-[#9CB5C4] underline-offset-4 transition hover:text-[#1E2C35]"
                  >
                    Request Membership
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-[#C9D6DE]/75 pt-5 text-xs text-[#4F6370] sm:gap-6">
                <div>
                  <span className="block font-serif-display text-xl font-semibold text-[#1E2C35]">
                    AirLabs v9
                  </span>
                  <span>Live schedule sync</span>
                </div>
                <span className="hidden h-7 w-px bg-[#C9D6DE] sm:inline-block" aria-hidden="true" />
                <div>
                  <span className="block font-serif-display text-xl font-semibold text-[#1E2C35]">
                    30-Day Horizon
                  </span>
                  <span>Multi-date availability</span>
                </div>
                <span className="hidden h-7 w-px bg-[#C9D6DE] sm:inline-block" aria-hidden="true" />
                <div>
                  <span className="block font-serif-display text-xl font-semibold text-[#1E2C35]">
                    Row-Locked
                  </span>
                  <span>Atomic seat protection</span>
                </div>
              </div>
            </div>

            {/* Right Floating Glass Departure Spotlight Card */}
            <div className="hidden lg:col-span-5 lg:block">
              <div className="rounded-3xl border border-white/80 bg-white/55 p-6 shadow-xl shadow-[#334856]/10 backdrop-blur-xl">
                <div className="flex items-center justify-between border-b border-[#C9D6DE]/70 pb-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#334856]">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    Next Scheduled Departure
                  </div>
                  {spotlightFlight ? (
                    <FlightStatusBadge status={spotlightFlight.flight_status} />
                  ) : (
                    <span className="rounded-full bg-[#E5EDF2] px-2.5 py-0.5 text-[11px] font-semibold text-[#334856]">
                      AirLabs Synced
                    </span>
                  )}
                </div>

                {spotlightFlight ? (
                  <div className="mt-5 space-y-5">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <p className="text-xs font-medium text-[#5E717D]">
                          {spotlightFlight.airline}
                        </p>
                        <p className="font-serif-display text-3xl font-semibold text-[#1E2C35]">
                          {spotlightFlight.flight_number}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-[#5E717D]">
                          Starting Fare
                        </p>
                        <p className="font-serif-display text-3xl font-semibold text-[#334856]">
                          {formatCurrency(spotlightFlight.ticket_price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-white/90 bg-white/65 px-4 py-3.5">
                      <div>
                        <p className="text-xl font-semibold text-[#1E2C35]">
                          {spotlightFlight.origin_iata}
                        </p>
                        <p className="text-[11px] text-[#5E717D]">
                          {formatTimeShort(spotlightFlight.departure_time)}
                        </p>
                      </div>

                      <div className="flex flex-1 flex-col items-center px-4">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-[#5C7A8C]">
                          {formatFlightDuration(spotlightFlight.duration_minutes)}
                        </span>
                        <div className="mt-1 flex w-full items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#7C9BAE]" />
                          <span className="h-px flex-1 border-t border-dashed border-[#7C9BAE]" />
                          <Plane className="h-3.5 w-3.5 text-[#334856]" />
                          <span className="h-px flex-1 border-t border-dashed border-[#7C9BAE]" />
                          <span className="h-1.5 w-1.5 rounded-full bg-[#334856]" />
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-xl font-semibold text-[#1E2C35]">
                          {spotlightFlight.destination_iata}
                        </p>
                        <p className="text-[11px] text-[#5E717D]">
                          {formatTimeShort(spotlightFlight.arrival_time)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#485C68]">
                      <span>
                        {formatDateShort(spotlightFlight.departure_time)} •{" "}
                        {spotlightFlight.available_seats} seats open
                      </span>
                      <Link
                        to={`/flights/${spotlightFlight.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#334856] hover:text-[#1E2C35]"
                      >
                        Inspect status
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3 text-xs text-[#485C68]">
                    <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
                      COK → DEL • Live Network
                    </p>
                    <p className="leading-relaxed">
                      Search any origin and destination below to view live
                      departures, schedules, and open seats.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Floating Frosted Quick Search Bar */}
          <div className="mt-12 rounded-2xl border border-white/85 bg-white/80 p-4 shadow-xl shadow-[#334856]/10 backdrop-blur-xl sm:p-6">
            <form
              onSubmit={handleQuickSearch}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
            >
              <div className="lg:col-span-4">
                <FlightSuggestionInput
                  id="home-origin"
                  label="Origin"
                  type="airport"
                  value={origin}
                  onChange={setOrigin}
                  placeholder="COK, Kochi, Mumbai..."
                  icon={<MapPin className="h-3.5 w-3.5 text-[#5C7A8C]" />}
                />
              </div>

              <div className="lg:col-span-4">
                <FlightSuggestionInput
                  id="home-destination"
                  label="Destination"
                  type="airport"
                  value={destination}
                  onChange={setDestination}
                  placeholder="DEL, Delhi, London..."
                  icon={<Compass className="h-3.5 w-3.5 text-[#5C7A8C]" />}
                />
              </div>

              <div className="lg:col-span-2">
                <label
                  htmlFor="home-date"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
                >
                  <Calendar className="h-3.5 w-3.5 text-[#5C7A8C]" />
                  Departure
                </label>
                <input
                  id="home-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full rounded-xl border border-[#D5E0E6] bg-white px-3 py-2.5 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
                />
              </div>

              <div className="sm:self-end lg:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#334856] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#273843]"
                >
                  <Search className="h-4 w-4" />
                  Search
                </button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D5E0E6]/70 pt-3.5 text-xs">
              <span className="font-medium text-[#5E717D]">Popular routes:</span>
              {POPULAR_ROUTES.map((route) => (
                <Link
                  key={`${route.origin}-${route.destination}`}
                  to={`/flights?origin=${route.origin}&destination=${route.destination}`}
                  className="rounded-full border border-[#D5E0E6] bg-[#F6F8F9] px-3 py-1 text-xs font-medium text-[#334856] transition hover:border-[#7C9BAE] hover:bg-white"
                >
                  {route.origin} → {route.destination}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Minimalist Trust & Telemetry Strip */}
      <section className="border-b border-[#D5E0E6] bg-white">
        <div className="mx-auto grid max-w-7xl divide-y divide-[#E4ECF0] px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x lg:px-8">
          <div className="flex items-center gap-3.5 py-5 sm:border-b sm:border-r sm:border-[#E4ECF0] sm:px-5 sm:py-6 lg:border-b-0 lg:border-r-0 lg:pl-0">
            <Radio className="h-5 w-5 shrink-0 text-[#5C7A8C]" />
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                AirLabs v9 Telemetry
              </p>
              <p className="text-xs text-[#5E717D]">
                Live schedule &amp; gate updates
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-5 sm:border-b sm:border-[#E4ECF0] sm:px-5 sm:py-6 lg:border-b-0">
            <Lock className="h-5 w-5 shrink-0 text-[#5C7A8C]" />
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                Zero Overbooking
              </p>
              <p className="text-xs text-[#5E717D]">
                Atomic database seat locking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-5 sm:border-r sm:border-[#E4ECF0] sm:px-5 sm:py-6 lg:border-r-0">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#5C7A8C]" />
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                Curated Onboarding
              </p>
              <p className="text-xs text-[#5E717D]">
                Administrator-approved accounts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-5 sm:px-5 sm:py-6 lg:pr-0">
            <Plane className="h-5 w-5 shrink-0 text-[#5C7A8C]" />
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                Flexible Departures
              </p>
              <p className="text-xs text-[#5E717D]">
                Domestic & international hubs
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Signature Corridors Showcase */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            Signature Network
          </p>
          <h2 className="font-serif-display text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
            Curated Air Corridors
          </h2>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_ROUTES.map((route) => (
            <Link
              key={`${route.origin}-${route.destination}-card`}
              to={`/flights?origin=${route.origin}&destination=${route.destination}`}
              className="group relative overflow-hidden rounded-2xl border border-[#D5E0E6] bg-gradient-to-br from-white via-[#F6F8F9] to-[#E6EEF3] p-5 transition hover:border-[#7C9BAE] hover:shadow-md hover:shadow-[#5C7A8C]/10"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                {route.subtitle}
              </p>
              <p className="mt-2 font-serif-display text-2xl font-semibold text-[#1E2C35]">
                {route.origin} — {route.destination}
              </p>
              <p className="mt-0.5 text-xs text-[#5E717D]">{route.title}</p>

              <div className="mt-5 flex items-center justify-between border-t border-[#DCE5EA] pt-3 text-xs">
                <span className="text-[#5E717D]">{route.duration}</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#334856] transition-transform group-hover:translate-x-0.5">
                  Explore
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Featured Live Departures */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D5E0E6] pb-5">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
              Upcoming Departures
            </p>
            <h2 className="font-serif-display text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
              Scheduled Flights
            </h2>
          </div>
          <Link
            to="/flights"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D5E0E6] bg-white px-4 py-1.5 text-xs font-medium text-[#334856] transition hover:border-[#7C9BAE] hover:bg-[#EEF2F4]"
          >
            View all departures
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-44 animate-pulse rounded-2xl border border-[#DCE5EA] bg-white/70 p-6"
              />
            ))}
          </div>
        ) : featuredFlights && featuredFlights.results.length > 0 ? (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {featuredFlights.results.map((flight) => (
              <Link
                key={flight.id}
                to={`/flights/${flight.id}`}
                className="group overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white transition hover:border-[#7C9BAE] hover:shadow-lg hover:shadow-[#5C7A8C]/10"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F4] bg-[#F8FAFB] px-4 py-3 sm:px-6">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#5C7A8C]">
                    {flight.airline} • {flight.flight_number}
                  </span>
                  <FlightStatusBadge status={flight.flight_status} />
                </div>

                <div className="p-4 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-xl font-semibold tracking-tight text-[#1E2C35] sm:gap-2.5 sm:text-2xl">
                        <span>{flight.origin_iata}</span>
                        <span className="h-px w-5 border-t border-dashed border-[#9CB5C4]" />
                        <Plane className="h-4 w-4 text-[#5C7A8C] transition-transform group-hover:translate-x-0.5" />
                        <span className="h-px w-5 border-t border-dashed border-[#9CB5C4]" />
                        <span>{flight.destination_iata}</span>
                      </p>
                      <p className="mt-1 truncate text-xs text-[#5E717D]">
                        {flight.origin} to {flight.destination}
                      </p>
                    </div>

                    <p className="font-serif-display shrink-0 text-2xl font-semibold text-[#1E2C35]">
                      {formatCurrency(flight.ticket_price)}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EEF2] pt-4 text-xs text-[#5E717D]">
                    <span>
                      {formatDateShort(flight.departure_time)} •{" "}
                      <strong className="font-semibold text-[#1E2C35]">
                        {formatTimeShort(flight.departure_time)}
                      </strong>{" "}
                      – {formatTimeShort(flight.arrival_time)} (
                      {formatFlightDuration(flight.duration_minutes)})
                    </span>
                    <span className="font-medium text-[#334856]">
                      {flight.available_seats} seats open
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-[#D5E0E6] bg-white p-10 text-center">
            <p className="text-sm font-medium text-[#1E2C35]">
              Explore real-time domestic and international routes.
            </p>
            <p className="mt-1 text-xs text-[#5E717D]">
              Search any origin and destination to sync available AirLabs schedules.
            </p>
            <Link
              to="/flights"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#273843]"
            >
              Browse Flights
            </Link>
          </div>
        )}
      </section>

      {/* 5. Classic Editorial Split — Cabin Horizon */}
      <section className="border-y border-[#D5E0E6] bg-[#EEF2F4]/70">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-white/90 bg-white p-2.5 shadow-xl shadow-[#5C7A8C]/10">
              <img
                src="/images/cabin-horizon.jpg"
                alt="Minimalist aircraft cabin window overlooking soft dawn horizon clouds"
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 px-2 pb-1 text-xs text-[#5E717D]">
                <span className="font-medium text-[#334856]">
                  Calm Architectural Experience
                </span>
                <span>Clarity from search to boarding</span>
              </div>
            </div>
          </div>

          <div className="space-y-8 lg:col-span-6">
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5C7A8C]">
                The AirBooking Standard
              </p>
              <h2 className="font-serif-display text-3xl font-semibold leading-tight text-[#1E2C35] sm:text-4xl">
                Designed around clarity, reliability, and quiet confidence.
              </h2>
              <p className="text-sm leading-relaxed text-[#5E717D]">
                No cluttered upsells or confusing fare traps. Every departure displays clear schedules, real seat counts, and dependable reservation records.
              </p>
            </div>

            <div className="space-y-5">
              {PLATFORM_PILLARS.map((pillar) => (
                <div
                  key={pillar.step}
                  className="flex gap-4 border-t border-[#D5E0E6] pt-4"
                >
                  <span className="font-serif-display text-xl font-semibold text-[#7C9BAE]">
                    {pillar.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#1E2C35]">
                      {pillar.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5E717D]">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Three-Step Reservation Rhythm & Closing Band */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-xl space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5C7A8C]">
            Simple Workflow
          </p>
          <h2 className="font-serif-display text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
            From search to boarding pass.
          </h2>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {RESERVATION_STEPS.map((item) => (
            <div
              key={item.number}
              className="rounded-2xl border border-[#D5E0E6] bg-white p-6"
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7C9BAE]">
                {item.number}
              </span>
              <h3 className="mt-2 text-base font-semibold text-[#1E2C35]">
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5E717D]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-3xl border border-[#C9D6DE] bg-gradient-to-br from-[#334856] to-[#527082] px-5 py-10 text-center text-white shadow-lg shadow-[#334856]/15 sm:px-12 sm:py-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#DCE6EC]">
            Ready When You Are
          </p>
          <h2 className="font-serif-display mx-auto mt-3 max-w-2xl text-3xl font-semibold sm:text-4xl">
            Plan your next departure with real-time precision.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm text-[#DCE6EC]">
            Browse upcoming schedules publicly or create a traveler account for seat reservations and My Trips management.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/flights"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-[#1E2C35] transition hover:bg-[#EEF2F4]"
            >
              Search Flights
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to={isAuthenticated ? secondaryCta.to : "/register"}
              className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-3 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              {isAuthenticated ? secondaryCta.label : "Create Account"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
