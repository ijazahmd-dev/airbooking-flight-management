import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { AppShell } from "@/components/layout/AppShell";
import { AdminRoute, ProtectedRoute } from "@/app/router/RouteGuards";
import { useAuth } from "@/features/auth/context/AuthContext";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";

vi.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

function renderWithRouter(ui: React.ReactNode, initialEntries = ["/"]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Authentication validation, protected routes, and admin navigation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates login form inputs before calling login", async () => {
    const loginFn = vi.fn();
    mockedUseAuth.mockReturnValue({
      user: null,
      isInitialized: true,
      isAuthenticated: false,
      isApproved: false,
      isAdmin: false,
      login: loginFn,
      register: vi.fn(),
      logout: vi.fn(),
      updateMe: vi.fn(),
      refreshUser: vi.fn(),
    });

    const user = userEvent.setup();
    renderWithRouter(<LoginPage />, ["/login"]);

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(loginFn).not.toHaveBeenCalled();
  });

  it("validates password confirmation on registration", async () => {
    const registerFn = vi.fn();
    mockedUseAuth.mockReturnValue({
      user: null,
      isInitialized: true,
      isAuthenticated: false,
      isApproved: false,
      isAdmin: false,
      login: vi.fn(),
      register: registerFn,
      logout: vi.fn(),
      updateMe: vi.fn(),
      refreshUser: vi.fn(),
    });

    const user = userEvent.setup();
    renderWithRouter(<RegisterPage />, ["/register"]);

    await user.type(screen.getByLabelText(/first name/i), "Alice");
    await user.type(screen.getByLabelText(/last name/i), "Traveler");
    await user.type(screen.getByLabelText(/email address/i), "alice@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass123!");
    await user.type(screen.getByLabelText(/confirm password/i), "Mismatch123!");
    await user.click(screen.getByRole("button", { name: /register/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(registerFn).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated users from ProtectedRoute to /login and blocks non-admins from AdminRoute", async () => {
    mockedUseAuth.mockReturnValue({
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
    });

    renderWithRouter(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/my-trips" element={<div>My Trips Secret</div>} />
        </Route>
      </Routes>,
      ["/my-trips"],
    );

    expect(await screen.findByText("Login Screen")).toBeInTheDocument();

    // Approved normal user cannot access AdminRoute
    mockedUseAuth.mockReturnValue({
      user: {
        id: "u1",
        email: "user@example.com",
        first_name: "Normal",
        last_name: "User",
        role: "USER",
        approval_status: "APPROVED",
        date_joined: "2026-12-01T00:00:00Z",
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
    });

    renderWithRouter(
      <Routes>
        <Route path="/dashboard" element={<div>User Dashboard</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin/dashboard" element={<div>Admin Panel</div>} />
        </Route>
      </Routes>,
      ["/admin/dashboard"],
    );

    expect(await screen.findByText("User Dashboard")).toBeInTheDocument();
  });

  it("shows admin navigation only to administrators", async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        id: "u1",
        email: "user@example.com",
        first_name: "Regular",
        last_name: "User",
        role: "USER",
        approval_status: "APPROVED",
        date_joined: "2026-12-01T00:00:00Z",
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
    });

    const { rerender } = renderWithRouter(
      <AppShell>
        <div>Body</div>
      </AppShell>,
    );

    expect(screen.getByRole("link", { name: "My Trips" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "User Management" })).not.toBeInTheDocument();

    mockedUseAuth.mockReturnValue({
      user: {
        id: "a1",
        email: "admin@example.com",
        first_name: "Admin",
        last_name: "Boss",
        role: "ADMIN",
        approval_status: "APPROVED",
        date_joined: "2026-12-01T00:00:00Z",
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
    });

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AppShell>
            <div>Body</div>
          </AppShell>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const nav = within(
        screen.getByRole("navigation", { name: /primary navigation/i }),
      );
      expect(nav.getByRole("link", { name: "Flights" })).toBeInTheDocument();
      expect(nav.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
      expect(nav.getByRole("link", { name: "User Management" })).toBeInTheDocument();
      expect(nav.getByRole("link", { name: "Flight Management" })).toBeInTheDocument();
      expect(nav.getByRole("link", { name: "Booking Management" })).toBeInTheDocument();
      expect(nav.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
      expect(nav.queryByRole("link", { name: "My Trips" })).not.toBeInTheDocument();
    });
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "My Trips" })).not.toBeInTheDocument();
  });

  it("asks for confirmation before logging out", async () => {
    const logoutFn = vi.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      user: {
        id: "u1",
        email: "user@example.com",
        first_name: "Regular",
        last_name: "User",
        role: "USER",
        approval_status: "APPROVED",
        date_joined: "2026-12-01T00:00:00Z",
      },
      isInitialized: true,
      isAuthenticated: true,
      isApproved: true,
      isAdmin: false,
      login: vi.fn(),
      register: vi.fn(),
      logout: logoutFn,
      updateMe: vi.fn(),
      refreshUser: vi.fn(),
    });

    const user = userEvent.setup();
    renderWithRouter(
      <AppShell>
        <div>Body</div>
      </AppShell>,
    );

    await user.click(screen.getByRole("button", { name: /logout/i }));
    expect(
      await screen.findByRole("heading", { name: /log out of airbooking\?/i }),
    ).toBeInTheDocument();
    expect(logoutFn).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /stay logged in/i }));
    expect(logoutFn).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /logout/i }));
    await user.click(
      await screen.findByRole("button", { name: /yes, log out/i }),
    );
    await waitFor(() => {
      expect(logoutFn).toHaveBeenCalledTimes(1);
    });
  });
});

