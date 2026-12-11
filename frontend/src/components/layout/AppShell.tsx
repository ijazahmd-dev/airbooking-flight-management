import { LogOut, Menu, Plane, ShieldCheck, UserCircle2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";

interface AppShellProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
}

export function AppShell({ children }: AppShellProps) {
  const { user, isAuthenticated, isApproved, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();

  const navItems: NavItem[] = [{ to: "/flights", label: "Flights" }];
  if (isAuthenticated && isApproved) {
    navItems.push({ to: "/my-trips", label: "My Trips" });
    if (isAdmin) {
      navItems.push({ to: "/admin/dashboard", label: "Dashboard" });
      navItems.push({ to: "/admin/users", label: "User Management" });
      navItems.push({ to: "/admin/flights", label: "Flight Management" });
      navItems.push({ to: "/admin/bookings", label: "Booking Management" });
    } else {
      navItems.push({ to: "/dashboard", label: "Dashboard" });
    }
    navItems.push({ to: "/profile", label: "Profile" });
  } else {
    navItems.push({ to: "/login", label: "Sign In" });
    navItems.push({ to: "/register", label: "Register" });
  }

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success("Signed out successfully.");
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
      setMobileMenuOpen(false);
    }
  };

  const homeTarget =
    isAuthenticated && isApproved
      ? isAdmin
        ? "/admin/dashboard"
        : "/dashboard"
      : "/flights";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to={homeTarget}
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white">
              <Plane className="h-5 w-5" />
            </span>
            <span>AirBooking</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive
                      ? "text-sky-600"
                      : "text-slate-600 hover:text-slate-900"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {isAuthenticated && user && (
              <div className="flex items-center gap-3 border-l border-slate-200 pl-5">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  {isAdmin ? (
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-slate-500" />
                  )}
                  <span className="font-medium text-slate-900">
                    {user.first_name}
                  </span>
                  <RoleBadge role={user.role} />
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={loggingOut}
                  onClick={() => void handleLogout()}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </Button>
              </div>
            )}
          </nav>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? "bg-sky-50 text-sky-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {isAuthenticated && user && (
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-slate-900">
                      {user.email}
                    </span>
                    <RoleBadge role={user.role} />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={loggingOut}
                    onClick={() => void handleLogout()}
                  >
                    Logout
                  </Button>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        AirBooking Flight Booking Platform
      </footer>
    </div>
  );
}
