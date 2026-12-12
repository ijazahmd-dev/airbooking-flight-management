import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from "./RouteGuards";

const HomePage = lazy(() =>
  import("@/features/flights/pages/HomePage").then((m) => ({
    default: m.HomePage,
  })),
);
const FlightSearchPage = lazy(() =>
  import("@/features/flights/pages/FlightSearchPage").then((m) => ({
    default: m.FlightSearchPage,
  })),
);
const LoginPage = lazy(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({
    default: m.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import("@/features/auth/pages/RegisterPage").then((m) => ({
    default: m.RegisterPage,
  })),
);
const PendingApprovalPage = lazy(() =>
  import("@/features/auth/pages/PendingApprovalPage").then((m) => ({
    default: m.PendingApprovalPage,
  })),
);
const RejectedAccountPage = lazy(() =>
  import("@/features/auth/pages/RejectedAccountPage").then((m) => ({
    default: m.RejectedAccountPage,
  })),
);

const UserDashboardPage = lazy(() =>
  import("@/features/auth/pages/UserDashboardPage").then((m) => ({
    default: m.UserDashboardPage,
  })),
);
const ProfilePage = lazy(() =>
  import("@/features/auth/pages/ProfilePage").then((m) => ({
    default: m.ProfilePage,
  })),
);
const FlightDetailsPage = lazy(() =>
  import("@/features/flights/pages/FlightDetailsPage").then((m) => ({
    default: m.FlightDetailsPage,
  })),
);
const BookFlightPage = lazy(() =>
  import("@/features/bookings/pages/BookFlightPage").then((m) => ({
    default: m.BookFlightPage,
  })),
);
const BookingPaymentPage = lazy(() =>
  import("@/features/bookings/pages/BookingPaymentPage").then((m) => ({
    default: m.BookingPaymentPage,
  })),
);
const BookingConfirmationPage = lazy(() =>
  import("@/features/bookings/pages/BookingConfirmationPage").then((m) => ({
    default: m.BookingConfirmationPage,
  })),
);
const MyTripsPage = lazy(() =>
  import("@/features/bookings/pages/MyTripsPage").then((m) => ({
    default: m.MyTripsPage,
  })),
);
const BookingDetailsPage = lazy(() =>
  import("@/features/bookings/pages/BookingDetailsPage").then((m) => ({
    default: m.BookingDetailsPage,
  })),
);
const AdminReviewsPage = lazy(() =>
  import("@/features/reviews/pages/AdminReviewsPage").then((m) => ({
    default: m.AdminReviewsPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import("@/features/admin/pages/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const UserManagementPage = lazy(() =>
  import("@/features/admin/pages/UserManagementPage").then((m) => ({
    default: m.UserManagementPage,
  })),
);
const AdminFlightsPage = lazy(() =>
  import("@/features/admin/pages/AdminFlightsPage").then((m) => ({
    default: m.AdminFlightsPage,
  })),
);
const AdminBookingsPage = lazy(() =>
  import("@/features/admin/pages/AdminBookingsPage").then((m) => ({
    default: m.AdminBookingsPage,
  })),
);
const AdminNotificationsPage = lazy(() =>
  import("@/features/notifications/pages/AdminNotificationsPage").then((m) => ({
    default: m.AdminNotificationsPage,
  })),
);

function HomeOrAdminRedirect() {
  const { isAuthenticated, isApproved, isAdmin } = useAuth();
  if (isAuthenticated && isApproved && isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <HomePage />;
}

function UserOnlyMyTrips() {
  const { isAdmin } = useAuth();
  if (isAdmin) {
    return <Navigate to="/admin/bookings" replace />;
  }
  return <MyTripsPage />;
}

function UserOnlyDashboard() {
  const { isAdmin } = useAuth();
  if (isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  return <UserDashboardPage />;
}

export function AppRouter() {
  return (
    <AppShell>
      <Suspense fallback={<LoadingScreen message="Loading page..." />}>
        <Routes>
          <Route path="/" element={<HomeOrAdminRedirect />} />

          {/* Public Flight Search & Details */}
          <Route path="/flights" element={<FlightSearchPage />} />
          <Route path="/flights/:id" element={<FlightDetailsPage />} />

          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route path="/pending-approval" element={<PendingApprovalPage />} />
          <Route path="/account-rejected" element={<RejectedAccountPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<UserOnlyDashboard />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/flights/:id/book" element={<BookFlightPage />} />
            <Route path="/bookings/:id/payment" element={<BookingPaymentPage />} />
            <Route
              path="/bookings/:id/confirmation"
              element={<BookingConfirmationPage />}
            />
            <Route path="/my-trips" element={<UserOnlyMyTrips />} />
            <Route path="/my-trips/:id" element={<BookingDetailsPage />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/approvals" element={<Navigate to="/admin/users" replace />} />
            <Route path="/admin/users/pending" element={<Navigate to="/admin/users" replace />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
            <Route path="/admin/flights" element={<AdminFlightsPage />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage />} />
            <Route path="/admin/bookings/:id" element={<BookingDetailsPage />} />
            <Route path="/admin/reviews" element={<AdminReviewsPage />} />
            <Route
              path="/admin/notifications"
              element={<AdminNotificationsPage />}
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
