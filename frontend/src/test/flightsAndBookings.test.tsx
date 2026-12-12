import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookFlightPage } from "@/features/bookings/pages/BookFlightPage";
import { BookingPaymentPage } from "@/features/bookings/pages/BookingPaymentPage";
import { MyTripsPage } from "@/features/bookings/pages/MyTripsPage";
import { HomePage } from "@/features/flights/pages/HomePage";
import { FlightSearchPage } from "@/features/flights/pages/FlightSearchPage";
import * as bookingsApi from "@/features/bookings/services/bookingsApi";
import * as flightsApi from "@/features/flights/services/flightsApi";

vi.mock("@/features/flights/services/flightsApi");
vi.mock("@/features/bookings/services/bookingsApi");
vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    isInitialized: true,
    isAuthenticated: false,
    isApproved: false,
    isAdmin: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateMe: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

const sampleFlight = {
  id: "flight-1",
  flight_number: "AI101",
  airline: "Air India",
  airline_iata: "AI",
  flight_iata: "AI101",
  origin: "Cochin International Airport",
  origin_iata: "COK",
  destination: "Indira Gandhi International Airport",
  destination_iata: "DEL",
  departure_time: "2027-04-01T08:00:00Z",
  arrival_time: "2027-04-01T11:15:00Z",
  duration_minutes: 195,
  ticket_price: "150.00",
  total_seats: 120,
  available_seats: 12,
  flight_status: "ON_TIME" as const,
};

const samplePendingBooking = {
  id: "booking-1",
  booking_reference: "AB-TEST1234",
  user: "user-1",
  user_email: "alice@example.com",
  user_full_name: "Alice Traveler",
  flight: {
    id: sampleFlight.id,
    flight_number: sampleFlight.flight_number,
    airline: sampleFlight.airline,
    airline_iata: sampleFlight.airline_iata,
    flight_iata: sampleFlight.flight_iata,
    origin: sampleFlight.origin,
    origin_iata: sampleFlight.origin_iata,
    destination: sampleFlight.destination,
    destination_iata: sampleFlight.destination_iata,
    departure_time: sampleFlight.departure_time,
    arrival_time: sampleFlight.arrival_time,
    duration_minutes: sampleFlight.duration_minutes,
    flight_status: sampleFlight.flight_status,
  },
  seats: 2,
  unit_price: "150.00",
  total_amount: "300.00",
  booking_status: "PENDING_PAYMENT" as const,
  can_cancel: true,
  payment: null,
  created_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T10:00:00Z",
};

function renderWithQueryAndRouter(ui: React.ReactNode, initialEntries = ["/"]) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Flight search, booking flow, payment states, and My Trips", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(flightsApi.fetchFlightSuggestions).mockResolvedValue([]);
  });

  it("renders flight search results", async () => {
    vi.mocked(flightsApi.searchFlights).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleFlight],
    });

    renderWithQueryAndRouter(<FlightSearchPage />, ["/flights"]);

    expect(await screen.findByText("AI101")).toBeInTheDocument();
    expect(screen.getByText("Air India")).toBeInTheDocument();
    expect(screen.getByText("COK")).toBeInTheDocument();
    expect(screen.getByText("DEL")).toBeInTheDocument();
  });

  it("reserves seats on BookFlightPage and navigates to payment", async () => {
    vi.mocked(flightsApi.fetchFlightDetail).mockResolvedValue(sampleFlight);
    vi.mocked(bookingsApi.createBooking).mockResolvedValue(samplePendingBooking);

    const user = userEvent.setup();
    renderWithQueryAndRouter(
      <Routes>
        <Route path="/flights/:id/book" element={<BookFlightPage />} />
        <Route path="/bookings/:id/payment" element={<div>Payment Screen</div>} />
      </Routes>,
      ["/flights/flight-1/book"],
    );

    expect(await screen.findByText(/reserve seats & checkout/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /increase seats/i }));
    await user.click(
      screen.getByRole("button", { name: /reserve seats & continue to payment/i }),
    );

    await waitFor(() => {
      expect(bookingsApi.createBooking).toHaveBeenCalledWith(
        {
          flight: "flight-1",
          seats: 2,
        },
        expect.anything(),
      );
    });
    expect(await screen.findByText("Payment Screen")).toBeInTheDocument();
  });

  it("renders failed payment state when booking status is FAILED", async () => {
    vi.mocked(bookingsApi.fetchBookingDetail).mockResolvedValue({
      ...samplePendingBooking,
      booking_status: "FAILED",
      can_cancel: false,
      payment: {
        id: "pay-1",
        amount: "300.00",
        payment_status: "FAILED",
        payment_method: "CARD",
        transaction_reference: "SIM-TXN-FAIL999",
        failure_reason: "Simulated gateway decline.",
        created_at: "2026-12-10T10:01:00Z",
        updated_at: "2026-12-10T10:01:00Z",
      },
    });

    renderWithQueryAndRouter(
      <Routes>
        <Route path="/bookings/:id/payment" element={<BookingPaymentPage />} />
      </Routes>,
      ["/bookings/booking-1/payment"],
    );

    expect(await screen.findByText(/simulated payment failed/i)).toBeInTheDocument();
    expect(screen.getByText(/SIM-TXN-FAIL999/)).toBeInTheDocument();
  });

  it("renders My Trips and opens cancellation confirmation dialog", async () => {
    vi.mocked(bookingsApi.fetchBookings).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [samplePendingBooking],
    });
    vi.mocked(bookingsApi.cancelBooking).mockResolvedValue({
      detail: "Booking cancelled and reserved seats have been restored.",
      booking: {
        ...samplePendingBooking,
        booking_status: "CANCELLED",
        can_cancel: false,
      },
    });

    const user = userEvent.setup();
    renderWithQueryAndRouter(<MyTripsPage />, ["/my-trips"]);

    expect(await screen.findByText("AB-TEST1234")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    expect(
      await screen.findByText(/cancel booking ab-test1234\?/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /confirm cancellation/i }),
    );

    await waitFor(() => {
      expect(bookingsApi.cancelBooking).toHaveBeenCalledWith("booking-1", expect.anything());
    });
  });

  it("renders the HomePage hero and submits quick search filters to /flights", async () => {
    vi.mocked(flightsApi.searchFlights).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleFlight],
    });

    const user = userEvent.setup();
    renderWithQueryAndRouter(
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/flights" element={<div>Flights Destination Page</div>} />
      </Routes>,
      ["/"],
    );

    expect(
      await screen.findByRole("heading", {
        name: /quiet precision for every journey above the horizon/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("COK → DEL")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/origin/i), "COK");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(await screen.findByText("Flights Destination Page")).toBeInTheDocument();
  });

  it("shows airport and airline autocomplete suggestions on FlightSearchPage", async () => {
    vi.mocked(flightsApi.searchFlights).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleFlight],
    });
    vi.mocked(flightsApi.fetchFlightSuggestions).mockImplementation(async (type, q) => {
      if (type === "airport") {
        return [
          {
            iata_code: "COK",
            name: "Cochin International Airport",
            city: "Kochi",
            country_code: "IN",
          },
        ];
      }
      if (type === "airline" && q.toLowerCase().includes("air")) {
        return [{ iata_code: "AI", name: "Air India" }];
      }
      return [];
    });

    const user = userEvent.setup();
    renderWithQueryAndRouter(<FlightSearchPage />, ["/flights"]);

    const originInput = screen.getByLabelText(/^origin$/i);
    await user.click(originInput);
    await user.type(originInput, "k");

    const kochiOption = await screen.findByRole("option", {
      name: /kochi — cochin international airport/i,
    });
    await user.click(kochiOption);
    expect(originInput).toHaveValue("COK");

    const airlineInput = screen.getByLabelText(/^airline$/i);
    await user.click(airlineInput);
    await user.type(airlineInput, "air");

    const airIndiaOption = await screen.findByRole("option", {
      name: /air india/i,
    });
    await user.click(airIndiaOption);
    expect(airlineInput).toHaveValue("Air India");
  });

  it("validates card fields and runs multi-stage simulated payment authorization", async () => {
    vi.mocked(bookingsApi.fetchBookingDetail).mockResolvedValue(samplePendingBooking);
    vi.mocked(bookingsApi.payBooking).mockResolvedValue({
      detail: "Simulated payment succeeded and booking is confirmed.",
      booking: {
        ...samplePendingBooking,
        booking_status: "CONFIRMED",
        payment: {
          id: "pay-2",
          amount: "300.00",
          payment_status: "SUCCESS",
          payment_method: "CARD",
          transaction_reference: "SIM-TXN-OK123",
          failure_reason: "",
          created_at: "2026-12-10T10:02:00Z",
          updated_at: "2026-12-10T10:02:00Z",
        },
      },
    });

    const user = userEvent.setup();
    renderWithQueryAndRouter(
      <Routes>
        <Route path="/bookings/:id/payment" element={<BookingPaymentPage />} />
        <Route
          path="/bookings/:id/confirmation"
          element={<div>Confirmation Screen</div>}
        />
      </Routes>,
      ["/bookings/booking-1/payment"],
    );

    const payButton = await screen.findByRole("button", {
      name: /pay \$300\.00 securely/i,
    });
    await user.click(payButton);

    expect(
      await screen.findByText(/enter a valid 13 to 16-digit card number/i),
    ).toBeInTheDocument();
    expect(bookingsApi.payBooking).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole("button", { name: /auto-fill visa/i }),
    );
    await user.click(payButton);

    expect(
      await screen.findByText(/processing payment/i),
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(bookingsApi.payBooking).toHaveBeenCalledWith("booking-1", {
          payment_method: "CARD",
        });
      },
      { timeout: 3500 },
    );

    expect(
      await screen.findByText("Confirmation Screen", {}, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});
