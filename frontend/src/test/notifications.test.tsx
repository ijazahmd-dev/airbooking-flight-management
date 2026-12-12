import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminRoute } from "@/app/router/RouteGuards";
import { BookingCard } from "@/features/bookings/components/BookingCard";
import { BookingConfirmationPage } from "@/features/bookings/pages/BookingConfirmationPage";
import { BookingDetailsPage } from "@/features/bookings/pages/BookingDetailsPage";
import * as bookingsApi from "@/features/bookings/services/bookingsApi";
import type { Booking } from "@/features/bookings/types/booking.types";
import { FlightDetailsPage } from "@/features/flights/pages/FlightDetailsPage";
import * as flightsApi from "@/features/flights/services/flightsApi";
import { AdminNotificationsPage } from "@/features/notifications/pages/AdminNotificationsPage";
import * as notificationsApi from "@/features/notifications/services/notificationsApi";
import type { AdminNotification } from "@/features/notifications/types/notification.types";
import * as reviewsApi from "@/features/reviews/services/reviewsApi";

const mockAuthState = {
  user: {
    id: "admin-1",
    email: "admin@example.com",
    first_name: "Ops",
    last_name: "Admin",
    role: "ADMIN" as "ADMIN" | "USER",
    approval_status: "APPROVED" as const,
    is_active: true,
    date_joined: "2026-01-01T00:00:00Z",
  },
  isInitialized: true,
  isAuthenticated: true,
  isApproved: true,
  isAdmin: true,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateMe: vi.fn(),
  refreshUser: vi.fn(),
};

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));
vi.mock("@/features/notifications/services/notificationsApi");
vi.mock("@/features/bookings/services/bookingsApi");
vi.mock("@/features/flights/services/flightsApi");
vi.mock("@/features/reviews/services/reviewsApi");

function renderWithClient(ui: React.ReactElement, initialEntries = ["/"]) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const sampleSentNotif: AdminNotification = {
  id: "notif-sent-1",
  user: "user-1",
  user_full_name: "Alice Thompson",
  booking: "booking-1",
  booking_reference: "AB-CONF01",
  flight: "flight-1",
  flight_number: "AB101",
  notification_type: "BOOKING_CONFIRMED",
  idempotency_key: "booking_confirmed:booking-1",
  recipient_email: "alice@example.com",
  subject: "AirBooking Confirmation — AB-CONF01 (AB101)",
  context_snapshot: { booking_reference: "AB-CONF01", total_amount: "420.00" },
  status: "SENT",
  attempt_count: 1,
  last_error: "",
  created_at: "2026-12-10T09:00:00Z",
  sent_at: "2026-12-10T09:00:05Z",
  updated_at: "2026-12-10T09:00:05Z",
};

const sampleFailedNotif: AdminNotification = {
  id: "notif-fail-1",
  user: "user-2",
  user_full_name: "Bob Miller",
  booking: "booking-2",
  booking_reference: "AB-DELAY02",
  flight: "flight-2",
  flight_number: "AB202",
  notification_type: "FLIGHT_DELAYED",
  idempotency_key: "flight_delayed:flight-2:booking-2:abc123",
  recipient_email: "bob@example.com",
  subject: "Flight Delay Update — AirBooking AB202",
  context_snapshot: { delay_minutes: 45, booking_reference: "AB-DELAY02" },
  status: "FAILED",
  attempt_count: 3,
  last_error: "SMTPConnectError: Timed out connecting to mail server",
  created_at: "2026-12-10T10:00:00Z",
  sent_at: null,
  updated_at: "2026-12-10T10:02:00Z",
};

const confirmedBooking: Booking = {
  id: "booking-1",
  booking_reference: "AB-CONF01",
  user: "user-1",
  user_email: "alice@example.com",
  user_full_name: "Alice Thompson",
  flight: {
    id: "flight-1",
    flight_number: "AB101",
    airline: "AirBooking Air",
    airline_iata: "AB",
    flight_iata: "AB101",
    origin: "Cochin International Airport",
    origin_iata: "COK",
    destination: "Dubai International Airport",
    destination_iata: "DXB",
    departure_time: "2027-01-10T08:00:00Z",
    arrival_time: "2027-01-10T11:30:00Z",
    duration_minutes: 210,
    flight_status: "SCHEDULED",
  },
  seats: 2,
  unit_price: "210.00",
  total_amount: "420.00",
  booking_status: "CONFIRMED",
  can_cancel: true,
  payment: {
    id: "pay-1",
    amount: "420.00",
    payment_status: "SUCCESS",
    payment_method: "CARD",
    transaction_reference: "SIM-TXN-1",
    failure_reason: "",
    created_at: "2026-12-10T09:00:00Z",
    updated_at: "2026-12-10T09:00:00Z",
  },
  review_eligibility: "NOT_ELIGIBLE",
  review: null,
  created_at: "2026-12-10T09:00:00Z",
  updated_at: "2026-12-10T09:00:00Z",
};

describe("Admin Email Notifications & Traveler Async Messaging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.isAuthenticated = true;
    mockAuthState.isApproved = true;
    mockAuthState.isAdmin = true;
    mockAuthState.user.role = "ADMIN";
  });

  it("renders loading skeleton, empty state, and error state cleanly", async () => {
    vi.mocked(notificationsApi.fetchAdminNotifications).mockImplementation(
      () => new Promise(() => {}),
    );
    renderWithClient(<AdminNotificationsPage />);
    expect(screen.getByLabelText("Loading notifications")).toBeInTheDocument();

    vi.mocked(notificationsApi.fetchAdminNotifications).mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    renderWithClient(<AdminNotificationsPage />);
    expect(
      await screen.findByText("No email notifications found"),
    ).toBeInTheDocument();

    vi.mocked(notificationsApi.fetchAdminNotifications).mockRejectedValue(
      new Error("Server error"),
    );
    renderWithClient(<AdminNotificationsPage />);
    expect(
      await screen.findByText("Unable to load notification logs."),
    ).toBeInTheDocument();
  });

  it("renders notification rows, supports search/status/type filters, pagination, and inspect modal", async () => {
    vi.mocked(notificationsApi.fetchAdminNotifications).mockResolvedValue({
      count: 16,
      next: "/admin/notifications/?page=2",
      previous: null,
      results: [sampleSentNotif, sampleFailedNotif],
    });

    const user = userEvent.setup();
    renderWithClient(<AdminNotificationsPage />);

    expect(await screen.findByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByText("bob@example.com")).toBeInTheDocument();
    expect(screen.getByText("SENT")).toBeInTheDocument();
    expect(screen.getByText("FAILED")).toBeInTheDocument();
    expect(
      screen.getByText(/SMTPConnectError: Timed out connecting/i),
    ).toBeInTheDocument();

    // Pagination Next button requests page 2.
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await waitFor(() => {
      expect(notificationsApi.fetchAdminNotifications).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 }),
      );
    });

    // Search + Status + Type filters pass cleaned parameters.
    await user.selectOptions(
      screen.getByLabelText(/filter by notification status/i),
      "FAILED",
    );
    await user.selectOptions(
      screen.getByLabelText(/filter by notification type/i),
      "FLIGHT_DELAYED",
    );
    await user.type(
      screen.getByPlaceholderText(/search recipient, booking ref/i),
      "bob@example.com",
    );

    await waitFor(() => {
      expect(notificationsApi.fetchAdminNotifications).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "FAILED",
          notification_type: "FLIGHT_DELAYED",
          search: "bob@example.com",
        }),
      );
    });

    // Inspect modal opens cleanly with sanitized error and context snapshot.
    const inspectButtons = screen.getAllByRole("button", { name: /inspect/i });
    await user.click(inspectButtons[1]);
    expect(
      await screen.findByText(/Sanitized Last Error/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText("flight_delayed:flight-2:booking-2:abc123"),
    ).toBeInTheDocument();
  });

  it("shows confirmation before retrying FAILED notifications and handles retry states", async () => {
    vi.mocked(notificationsApi.fetchAdminNotifications).mockResolvedValue({
      count: 2,
      next: null,
      previous: null,
      results: [sampleSentNotif, sampleFailedNotif],
    });

    let resolveRetry!: (val: {
      detail: string;
      notification: AdminNotification;
    }) => void;
    vi.mocked(notificationsApi.retryAdminNotification).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRetry = resolve;
        }),
    );

    const user = userEvent.setup();
    renderWithClient(<AdminNotificationsPage />);

    // Only one Retry button (for FAILED row, not SENT row).
    const retryButtons = await screen.findAllByRole("button", {
      name: /^retry$/i,
    });
    expect(retryButtons).toHaveLength(1);

    await user.click(retryButtons[0]);
    expect(
      await screen.findByText("Confirm Notification Retry"),
    ).toBeInTheDocument();
    expect(notificationsApi.retryAdminNotification).not.toHaveBeenCalled();

    const confirmBtn = screen.getByRole("button", { name: /confirm retry/i });
    await user.click(confirmBtn);
    expect(confirmBtn).toBeDisabled();
    expect(notificationsApi.retryAdminNotification).toHaveBeenCalledWith(
      "notif-fail-1",
    );

    resolveRetry({
      detail: "Failed notification has been requeued for delivery.",
      notification: { ...sampleFailedNotif, status: "PENDING" },
    });

    await waitFor(() => {
      expect(
        screen.queryByText("Confirm Notification Retry"),
      ).not.toBeInTheDocument();
    });
  });

  it("blocks non-admin users from accessing /admin/notifications", () => {
    mockAuthState.isAdmin = false;
    mockAuthState.user.role = "USER";

    renderWithClient(
      <Routes>
        <Route path="/dashboard" element={<div>User Dashboard</div>} />
        <Route element={<AdminRoute />}>
          <Route
            path="/admin/notifications"
            element={<AdminNotificationsPage />}
          />
        </Route>
      </Routes>,
      ["/admin/notifications"],
    );

    expect(screen.getByText("User Dashboard")).toBeInTheDocument();
    expect(
      screen.queryByText("Email Notifications"),
    ).not.toBeInTheDocument();
  });

  it("communicates asynchronous email dispatch neutrally to travelers without claiming delivery", async () => {
    mockAuthState.isAdmin = false;
    mockAuthState.user.role = "USER";
    vi.mocked(bookingsApi.fetchBookingDetail).mockResolvedValue(
      confirmedBooking,
    );

    renderWithClient(
      <Routes>
        <Route
          path="/bookings/:id/confirmation"
          element={<BookingConfirmationPage />}
        />
      </Routes>,
      ["/bookings/booking-1/confirmation"],
    );

    expect(
      await screen.findByText(
        /a confirmation email will be sent to your registered email address/i,
      ),
    ).toBeInTheDocument();

    renderWithClient(
      <Routes>
        <Route path="/my-trips/:id" element={<BookingDetailsPage />} />
      </Routes>,
      ["/my-trips/booking-1"],
    );

    expect(
      await screen.findByText(
        /a confirmation email will be sent to your registered email address/i,
      ),
    ).toBeInTheDocument();
  });

  it("displays flight delay and cancellation alerts on FlightDetailsPage, BookingCard, and BookingDetailsPage", async () => {
    mockAuthState.isAdmin = false;
    mockAuthState.user.role = "USER";

    vi.mocked(reviewsApi.fetchFlightReviewSummary).mockResolvedValue({
      flight_id: "flight-1",
      average_rating: null,
      total_reviews: 0,
      rating_distribution: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 },
    });
    vi.mocked(flightsApi.fetchFlightDetail).mockResolvedValue({
      id: "flight-1",
      flight_number: "AB101",
      airline: "AirBooking Air",
      airline_iata: "AB",
      flight_iata: "AB101",
      origin: "Cochin International Airport",
      origin_iata: "COK",
      destination: "Dubai International Airport",
      destination_iata: "DXB",
      departure_time: "2027-01-10T08:00:00Z",
      arrival_time: "2027-01-10T11:30:00Z",
      duration_minutes: 210,
      ticket_price: "210.00",
      total_seats: 50,
      available_seats: 40,
      flight_status: "DELAYED",
    });
    vi.mocked(flightsApi.fetchFlightStatus).mockResolvedValue({
      flight_id: "flight-1",
      flight_number: "AB101",
      flight_iata: "AB101",
      airline: "AirBooking Air",
      airline_iata: "AB",
      origin: "Cochin International Airport",
      origin_iata: "COK",
      destination: "Dubai International Airport",
      destination_iata: "DXB",
      scheduled_departure: "2027-01-10T08:00:00Z",
      estimated_departure: "2027-01-10T08:45:00Z",
      actual_departure: null,
      scheduled_arrival: "2027-01-10T11:30:00Z",
      estimated_arrival: null,
      actual_arrival: null,
      departure_delay_minutes: 45,
      arrival_delay_minutes: null,
      departure_terminal: "T1",
      departure_gate: "G4",
      arrival_terminal: null,
      arrival_gate: null,
      aircraft_icao: "A320",
      normalized_status: "DELAYED",
      status_mapped: true,
      provider_raw_status: "delayed",
      data_source: "LIVE",
      is_stale: false,
      last_updated: "2027-01-10T06:00:00Z",
    });

    renderWithClient(
      <Routes>
        <Route path="/flights/:id" element={<FlightDetailsPage />} />
      </Routes>,
      ["/flights/flight-1"],
    );

    expect(
      await screen.findByText(/Flight Delayed \(\+45 minutes\)/i),
    ).toBeInTheDocument();

    const delayedBooking: Booking = {
      ...confirmedBooking,
      flight: {
        ...confirmedBooking.flight,
        flight_status: "DELAYED",
        departure_delay_minutes: 45,
        estimated_departure_time: "2027-01-10T08:45:00Z",
      },
    };
    renderWithClient(
      <BookingCard booking={delayedBooking} onRequestCancel={vi.fn()} />,
    );
    expect(screen.getByText(/\(\+45 min\)/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /live flight details/i }),
    ).toBeInTheDocument();

    const cancelledFlightBooking: Booking = {
      ...confirmedBooking,
      flight: {
        ...confirmedBooking.flight,
        flight_status: "CANCELLED",
      },
    };
    vi.mocked(bookingsApi.fetchBookingDetail).mockResolvedValue(
      cancelledFlightBooking,
    );
    renderWithClient(
      <Routes>
        <Route path="/my-trips/:id" element={<BookingDetailsPage />} />
      </Routes>,
      ["/my-trips/booking-1"],
    );
    expect(
      await screen.findByText(/Flight Cancelled Notice/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/contact AirBooking Air directly/i),
    ).toBeInTheDocument();
  });
});
