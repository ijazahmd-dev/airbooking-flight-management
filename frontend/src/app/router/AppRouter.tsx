import { Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "@/components/layout/AppShell";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { AdminBookingsPage } from "@/features/admin/pages/AdminBookingsPage";
import { AdminFlightsPage } from "@/features/admin/pages/AdminFlightsPage";
import { PendingApprovalsPage } from "@/features/admin/pages/PendingApprovalsPage";
import { UserManagementPage } from "@/features/admin/pages/UserManagementPage";
import { useAuth } from "@/features/auth/context/AuthContext";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { PendingApprovalPage } from "@/features/auth/pages/PendingApprovalPage";
import { ProfilePage } from "@/features/auth/pages/ProfilePage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { RejectedAccountPage } from "@/features/auth/pages/RejectedAccountPage";
import { UserDashboardPage } from "@/features/auth/pages/UserDashboardPage";
import { BookFlightPage } from "@/features/bookings/pages/BookFlightPage";
import { BookingConfirmationPage } from "@/features/bookings/pages/BookingConfirmationPage";
import { BookingDetailsPage } from "@/features/bookings/pages/BookingDetailsPage";
import { BookingPaymentPage } from "@/features/bookings/pages/BookingPaymentPage";
import { MyTripsPage } from "@/features/bookings/pages/MyTripsPage";
import { FlightDetailsPage } from "@/features/flights/pages/FlightDetailsPage";
import { FlightSearchPage } from "@/features/flights/pages/FlightSearchPage";
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from "./RouteGuards";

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
      to={user.role === "ADMIN" ? "/admin/approvals" : "/dashboard"}
      replace
    />
  );
}

export function AppRouter() {
  return (
    <AppShell>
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
          <Route path="/admin/approvals" element={<PendingApprovalsPage />} />
          <Route path="/admin/users" element={<UserManagementPage />} />
          <Route path="/admin/flights" element={<AdminFlightsPage />} />
          <Route path="/admin/bookings" element={<AdminBookingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
