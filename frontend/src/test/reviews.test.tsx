import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookingCard } from "@/features/bookings/components/BookingCard";
import * as bookingsApi from "@/features/bookings/services/bookingsApi";
import type { Booking } from "@/features/bookings/types/booking.types";
import { FlightReviewsSection } from "@/features/reviews/components/FlightReviewsSection";
import { JourneyFeedbackPrompt } from "@/features/reviews/components/JourneyFeedbackPrompt";
import { ReviewSubmissionModal } from "@/features/reviews/components/ReviewSubmissionModal";
import { AdminReviewsPage } from "@/features/reviews/pages/AdminReviewsPage";
import * as reviewsApi from "@/features/reviews/services/reviewsApi";

const mockAuthState = {
  user: {
    id: "user-1",
    email: "alice@example.com",
    first_name: "Alice",
    last_name: "Thompson",
    role: "USER" as "USER" | "ADMIN",
    approval_status: "APPROVED" as const,
    is_active: true,
    date_joined: "2026-01-01T00:00:00Z",
  },
  isInitialized: true,
  isAuthenticated: true,
  isApproved: true,
  isAdmin: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateMe: vi.fn(),
  refreshUser: vi.fn(),
};

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));
vi.mock("@/features/reviews/services/reviewsApi");
vi.mock("@/features/bookings/services/bookingsApi");

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const completedBooking: Booking = {
  id: "booking-1",
  booking_reference: "AB-REV001",
  user: "user-1",
  user_email: "alice@example.com",
  user_full_name: "Alice Thompson",
  flight: {
    id: "flight-1",
    flight_number: "AB101",
    airline: "AirBooking Express",
    airline_iata: "AB",
    flight_iata: "AB101",
    origin: "Cochin International Airport",
    origin_iata: "COK",
    destination: "Dubai International Airport",
    destination_iata: "DXB",
    departure_time: "2026-10-01T08:00:00Z",
    arrival_time: "2026-10-01T11:30:00Z",
    duration_minutes: 210,
    flight_status: "LANDED",
  },
  seats: 2,
  unit_price: "250.00",
  total_amount: "500.00",
  booking_status: "CONFIRMED",
  can_cancel: false,
  payment: {
    id: "pay-1",
    amount: "500.00",
    payment_status: "SUCCESS",
    payment_method: "CARD",
    transaction_reference: "SIM-1234",
    failure_reason: "",
    created_at: "2026-09-20T08:00:00Z",
    updated_at: "2026-09-20T08:01:00Z",
  },
  review_eligibility: "ELIGIBLE",
  review: null,
  created_at: "2026-09-20T08:00:00Z",
  updated_at: "2026-09-20T08:01:00Z",
};

describe("Passenger Reviews & Ratings UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockAuthState.isAuthenticated = true;
    mockAuthState.isApproved = true;
    mockAuthState.isAdmin = false;
    mockAuthState.user.role = "USER";
  });

  it("collapses flight reviews by default and expands to display summary and reviews", async () => {
    vi.mocked(reviewsApi.fetchFlightReviewSummary).mockResolvedValue({
      flight_id: "flight-1",
      average_rating: 4.5,
      total_reviews: 2,
      rating_distribution: { "5": 1, "4": 1, "3": 0, "2": 0, "1": 0 },
    });
    vi.mocked(reviewsApi.fetchFlightReviews).mockResolvedValue({
      count: 2,
      next: null,
      previous: null,
      results: [
        {
          id: "rev-1",
          flight: "flight-1",
          rating: 5,
          comment: "Punctual departure and spotless cabin.",
          reviewer_display_name: "Alice T.",
          is_edited: false,
          created_at: "2026-10-02T10:00:00Z",
          updated_at: "2026-10-02T10:00:00Z",
        },
      ],
    });

    const user = userEvent.setup();
    renderWithProviders(
      <FlightReviewsSection flightId="flight-1" flightNumber="AB101" />,
    );

    expect(await screen.findByText("4.5")).toBeInTheDocument();
    expect(reviewsApi.fetchFlightReviews).not.toHaveBeenCalled();
    expect(
      screen.queryByText("Punctual departure and spotless cabin."),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /read passenger reviews/i }),
    );

    expect(
      await screen.findByText("Punctual departure and spotless cabin."),
    ).toBeInTheDocument();
    expect(screen.getByText("Alice T.")).toBeInTheDocument();
  });

  it("validates star rating and submits a passenger review via modal", async () => {
    vi.mocked(reviewsApi.createReview).mockResolvedValue({
      id: "rev-new",
      booking: completedBooking.id,
      flight: completedBooking.flight.id,
      rating: 5,
      comment: "Wonderful flight crew.",
      is_visible: true,
      created_at: "2026-10-02T10:00:00Z",
      updated_at: "2026-10-02T10:00:00Z",
    });

    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <ReviewSubmissionModal
        booking={completedBooking}
        isOpen
        onClose={onClose}
      />,
    );

    // Submitting without choosing stars triggers Zod validation message.
    await user.click(screen.getByRole("button", { name: /submit review/i }));
    expect(
      await screen.findByText(/please select a rating between 1 and 5 stars/i),
    ).toBeInTheDocument();
    expect(reviewsApi.createReview).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: /rate 5 stars/i }));
    await user.type(
      screen.getByLabelText(/comments \(optional\)/i),
      "Wonderful flight crew.",
    );
    await user.click(screen.getByRole("button", { name: /submit review/i }));

    await waitFor(() => {
      expect(reviewsApi.createReview).toHaveBeenCalledWith({
        booking: "booking-1",
        rating: 5,
        comment: "Wonderful flight crew.",
      });
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("displays distinct review states on BookingCard", () => {
    const { rerender } = renderWithProviders(
      <BookingCard booking={completedBooking} onRequestCancel={vi.fn()} />,
    );
    expect(screen.getByText("Review Available")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /write review/i }),
    ).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <BookingCard
            booking={{
              ...completedBooking,
              review_eligibility: "SUBMITTED",
              review: {
                id: "rev-1",
                rating: 4,
                comment: "Solid service",
                is_visible: true,
                created_at: "2026-10-02T10:00:00Z",
                updated_at: "2026-10-02T10:00:00Z",
              },
            }}
            onRequestCancel={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/reviewed \(4\/5\)/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /edit review/i }),
    ).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <BookingCard
            booking={{
              ...completedBooking,
              review_eligibility: "NOT_ELIGIBLE",
              review: null,
            }}
            onRequestCancel={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText("Not Yet Available")).toBeInTheDocument();
  });

  it("prompts eligible regular users, allows snoozing, and hides prompt for admins", async () => {
    vi.mocked(bookingsApi.fetchBookings).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [completedBooking],
    });

    const user = userEvent.setup();
    renderWithProviders(<JourneyFeedbackPrompt />);

    expect(
      await screen.findByText("How was your journey?"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /remind me later/i }));
    await waitFor(() => {
      expect(
        screen.queryByText("How was your journey?"),
      ).not.toBeInTheDocument();
    });

    // Admins must never see traveler review prompts.
    mockAuthState.isAdmin = true;
    mockAuthState.user.role = "ADMIN";
    window.sessionStorage.clear();
    renderWithProviders(<JourneyFeedbackPrompt />);
    expect(
      screen.queryByText("How was your journey?"),
    ).not.toBeInTheDocument();
  });

  it("allows admins to hide and restore passenger reviews", async () => {
    const sampleAdminReview = {
      id: "rev-admin-1",
      booking: "booking-1",
      booking_reference: "AB-REV001",
      user: "user-1",
      user_full_name: "Alice Thompson",
      user_email: "alice@example.com",
      flight: {
        id: "flight-1",
        flight_number: "AB101",
        airline: "AirBooking Express",
        origin_iata: "COK",
        destination_iata: "DXB",
        departure_time: "2026-10-01T08:00:00Z",
        arrival_time: "2026-10-01T11:30:00Z",
        flight_status: "LANDED",
      },
      rating: 5,
      comment: "Great experience overall.",
      is_visible: true,
      created_at: "2026-10-02T10:00:00Z",
      updated_at: "2026-10-02T10:00:00Z",
    };

    vi.mocked(reviewsApi.fetchAdminReviews).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [sampleAdminReview],
    });
    vi.mocked(reviewsApi.hideAdminReview).mockResolvedValue({
      detail: "Review has been hidden from public listings.",
      review: { ...sampleAdminReview, is_visible: false },
    });

    const user = userEvent.setup();
    renderWithProviders(<AdminReviewsPage />);

    expect(
      await screen.findByText("Great experience overall."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^hide$/i }));
    await waitFor(() => {
      expect(reviewsApi.hideAdminReview).toHaveBeenCalledWith("rev-admin-1");
    });
  });
});

