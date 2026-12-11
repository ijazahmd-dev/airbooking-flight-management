import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { useAuth } from "@/features/auth/context/AuthContext";
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from "./RouteGuards";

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
const AdminDashboardPage = lazy(() =>
  import("@/features/admin/pages/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const PendingApprovalsPage = lazy(() =>
  import("@/features/admin/pages/PendingApprovalsPage").then((m) => ({
    default: m.PendingApprovalsPage,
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

function RootRedirect() {
  const { user, isInitialized } = useAuth();
  if (!isInitialized) {
    return <LoadingScreen />;
  }
  if (!user) {
    return <Navigate to="/flights" replace />;
  }
  if (user.approval_status === "PENDING") {
    return <Navigate to="/pending-approval" replace />;
  }
  if (user.approval_status === "REJECTED") {
    return <Navigate to="/account-rejected" replace />;
  }
  return (
    <Navigate
      to={user.role === "ADMIN" ? "/admin/dashboard" : "/dashboard"}
      replace
    />
  );
}

export function AppRouter() {
  return (
    <AppShell>
      <Suspense fallback={<LoadingScreen message="Loading page..." />}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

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
            <Route path="/dashboard" element={<UserDashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/flights/:id/book" element={<BookFlightPage />} />
            <Route path="/bookings/:id/payment" element={<BookingPaymentPage />} />
            <Route
              path="/bookings/:id/confirmation"
              element={<BookingConfirmationPage />}
            />
            <Route path="/my-trips" element={<MyTripsPage />} />
            <Route path="/my-trips/:id" element={<BookingDetailsPage />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/approvals" element={<PendingApprovalsPage />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
            <Route path="/admin/flights" element={<AdminFlightsPage />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
