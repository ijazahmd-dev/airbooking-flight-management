import { Briefcase, CheckCircle2, Plane, ShieldCheck, UserCircle2 } from "lucide-react";
import { Link } from "react-router-dom";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/features/auth/context/AuthContext";

export function UserDashboardPage() {
  const { user, isAdmin } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome, {user.first_name}
              </h1>
              <RoleBadge role={user.role} />
              <ApprovalStatusBadge status={user.approval_status} />
            </div>
            <p className="text-sm text-slate-600">
              Your account is active and verified with short-lived in-memory JWT access tokens and HttpOnly refresh cookies.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/flights"
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
            >
              <Plane className="h-4 w-4" />
              Search Flights
            </Link>
            <Link
              to="/my-trips"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Briefcase className="h-4 w-4" />
              My Trips
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCircle2 className="h-4 w-4" />
              Manage Profile
            </Link>
            {isAdmin && (
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Dashboard
              </Link>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <h2 className="text-base font-semibold text-slate-900">
              Account Verified
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-900">{user.email}</span>.
            Session state persists securely across page reloads via CSRF-protected token rotation.
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3 text-sky-700">
            <Plane className="h-5 w-5" />
            <h2 className="text-base font-semibold text-slate-900">
              Upcoming Modules
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Flight Search, Seat Booking, Simulated Checkout, My Trips, and Live Flight Status Tracking will be added in Phases 3–7.
          </p>
        </Card>
      </div>
    </div>
  );
}

