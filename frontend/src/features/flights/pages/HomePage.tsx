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
import { useSearchFlights } from "../hooks/useFlights";

const POPULAR_ROUTES = [
  { origin: "COK", destination: "DEL", label: "Kochi to Delhi" },
  { origin: "BOM", destination: "DEL", label: "Mumbai to Delhi" },
  { origin: "COK", destination: "DXB", label: "Kochi to Dubai" },
  { origin: "DEL", destination: "LHR", label: "Delhi to London" },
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
      {/* 1. Classic Minimalist Hero with Background Image & Overlay Typography */}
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
              "linear-gradient(108deg, rgba(244,247,249,0.94) 0%, rgba(223,234,240,0.84) 44%, rgba(124,155,174,0.34) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-t from-[#F6F8F9] to-transparent"
        />

        <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/60 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#334856] backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#5C7A8C]" />
              Classic Flight Reservations
            </div>

            <h1 className="font-serif-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#1E2C35] sm:text-5xl lg:text-6xl">
              Quiet precision for every journey above the horizon.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#485C68] sm:text-lg">
              Thoughtfully designed air travel booking—combining live AirLabs
              route schedules, concurrency-safe seat reservations, and calm trip
              management in one refined platform.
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
                className="inline-flex items-center gap-2 rounded-full border border-[#9CB5C4]/80 bg-white/55 px-6 py-3 text-sm font-medium tracking-wide text-[#1E2C35] backdrop-blur-md transition hover:bg-white/85"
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
          </div>

          {/* Floating Frosted Quick Search Bar */}
          <div className="mt-12 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-lg shadow-[#5C7A8C]/10 backdrop-blur-xl sm:p-6">
            <form
              onSubmit={handleQuickSearch}
              className="grid gap-4 md:grid-cols-12 md:items-end"
            >
              <div className="md:col-span-4">
                <label
                  htmlFor="home-origin"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#5C7A8C]" />
                  Origin
                </label>
                <input
                  id="home-origin"
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="COK, Kochi, Mumbai..."
                  className="w-full rounded-xl border border-[#D5E0E6] bg-white/90 px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#8B9CA7] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
                />
              </div>

              <div className="md:col-span-4">
                <label
                  htmlFor="home-destination"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5E717D]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#5C7A8C]" />
                  Destination
                </label>
                <input
                  id="home-destination"
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="DEL, Delhi, London..."
                  className="w-full rounded-xl border border-[#D5E0E6] bg-white/90 px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#8B9CA7] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
                />
              </div>

              <div className="md:col-span-2">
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
                  className="w-full rounded-xl border border-[#D5E0E6] bg-white/90 px-3 py-2.5 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#C9D7DF]"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#334856] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#273843]"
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
                  className="rounded-full border border-[#D5E0E6] bg-[#F6F8F9]/90 px-3 py-1 text-xs font-medium text-[#334856] transition hover:border-[#7C9BAE] hover:bg-white"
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
        <div className="mx-auto grid max-w-7xl divide-y divide-[#E4ECF0] px-4 sm:grid-cols-2 sm:divide-x sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="flex items-center gap-3.5 py-6 sm:px-6 first:sm:pl-0">
            <Radio className="h-5 w-5 shrink-0 text-[#5C7A8C]" />
            <div>
              <p className="text-sm font-semibold text-[#1E2C35]">
                AirLabs v9 Telemetry
              </p>
              <p className="text-xs text-[#5E717D]">
                Live schedule & gate updates
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 py-6 sm:px-6">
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

          <div className="flex items-center gap-3.5 py-6 sm:px-6">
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

          <div className="flex items-center gap-3.5 py-6 sm:px-6 last:lg:pr-0">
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

      {/* 3. Featured Live Departures */}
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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#334856] transition hover:text-[#1E2C35]"
          >
            View all departures
            <ArrowRight className="h-4 w-4" />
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
                className="group rounded-2xl border border-[#D5E0E6] bg-white p-6 transition hover:border-[#7C9BAE] hover:shadow-md hover:shadow-[#5C7A8C]/10"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#5C7A8C]">
                      {flight.airline} • {flight.flight_number}
                    </p>
                    <p className="mt-2 flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-[#1E2C35]">
                      <span>{flight.origin_iata}</span>
                      <span className="h-px w-6 bg-[#9CB5C4]" />
                      <Plane className="h-4 w-4 text-[#5C7A8C] transition-transform group-hover:translate-x-0.5" />
                      <span className="h-px w-6 bg-[#9CB5C4]" />
                      <span>{flight.destination_iata}</span>
                    </p>
                    <p className="mt-1 text-xs text-[#5E717D]">
                      {flight.origin} to {flight.destination}
                    </p>
                  </div>

                  <div className="text-right">
                    <FlightStatusBadge status={flight.flight_status} />
                    <p className="mt-2.5 text-xl font-semibold text-[#1E2C35]">
                      {formatCurrency(flight.ticket_price)}
                    </p>
                  </div>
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

      {/* 4. Classic Editorial Split — Cabin Horizon */}
      <section className="border-y border-[#D5E0E6] bg-[#EEF2F4]/70">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-white/90 bg-white p-2.5 shadow-xl shadow-[#5C7A8C]/10">
              <img
                src="/images/cabin-horizon.jpg"
                alt="Minimalist aircraft cabin window overlooking soft dawn horizon clouds"
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
              <div className="mt-2.5 flex items-center justify-between px-2 pb-1 text-xs text-[#5E717D]">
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

      {/* 5. Three-Step Reservation Rhythm & Closing Band */}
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

        <div className="mt-14 rounded-3xl border border-[#C9D6DE] bg-gradient-to-br from-[#334856] to-[#527082] px-6 py-12 text-center text-white shadow-lg shadow-[#334856]/15 sm:px-12">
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

