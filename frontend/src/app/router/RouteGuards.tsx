import { Navigate, Outlet, useLocation } from "react-router-dom";

import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { useAuth } from "@/features/auth/context/AuthContext";

export function PublicOnlyRoute() {
  const { user, isInitialized } = useAuth();

  if (!isInitialized) {
    return <LoadingScreen />;
  }

  if (user && user.approval_status === "APPROVED") {
    return (
      <Navigate
        to={user.role === "ADMIN" ? "/admin/dashboard" : "/dashboard"}
        replace
      />
    );
  }

  return <Outlet />;
}

export function ProtectedRoute() {
  const { user, isInitialized } = useAuth();
  const location = useLocation();

  if (!isInitialized) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.approval_status === "PENDING") {
    return <Navigate to="/pending-approval" replace />;
  }

  if (user.approval_status === "REJECTED") {
    return <Navigate to="/account-rejected" replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { user, isInitialized } = useAuth();
  const location = useLocation();

  if (!isInitialized) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.approval_status === "PENDING") {
    return <Navigate to="/pending-approval" replace />;
  }

  if (user.approval_status === "REJECTED") {
    return <Navigate to="/account-rejected" replace />;
  }

  if (user.role !== "ADMIN") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

