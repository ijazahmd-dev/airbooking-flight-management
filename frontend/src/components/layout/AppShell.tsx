import { LogOut, Menu, Plane, ShieldCheck, UserCircle2, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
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
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  const navItems: NavItem[] = [
    { to: "/", label: "Home" },
    { to: "/flights", label: "Flights" },
  ];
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

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F9] text-[#1E2C35]">
      <header className="sticky top-0 z-30 border-b border-[#D5E0E6]/80 bg-[#F6F8F9]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 text-lg font-semibold tracking-tight text-[#1E2C35]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C9D6DE] bg-[#334856] text-white shadow-xs">
              <Plane className="h-4 w-4" />
            </span>
            <span className="font-serif-display text-2xl font-semibold tracking-wide text-[#1E2C35]">
              airbooking
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `text-sm font-medium tracking-wide transition-colors ${
                    isActive
                      ? "text-[#334856] underline decoration-[#7C9BAE] decoration-2 underline-offset-8"
                      : "text-[#5E717D] hover:text-[#1E2C35]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {isAuthenticated && user && (
              <div className="flex items-center gap-3 border-l border-[#D5E0E6] pl-5">
                <div className="flex items-center gap-2 text-xs text-[#5E717D]">
                  {isAdmin ? (
                    <ShieldCheck className="h-4 w-4 text-[#334856]" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-[#5C7A8C]" />
                  )}
                  <span className="font-medium text-[#1E2C35]">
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
            className="inline-flex items-center justify-center rounded-lg p-2 text-[#5E717D] hover:bg-[#EEF2F4] hover:text-[#1E2C35] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#D5E0E6] bg-[#F6F8F9] px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? "bg-[#E6EEF2] text-[#334856]"
                        : "text-[#5E717D] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {isAuthenticated && user && (
                <div className="mt-2 flex items-center justify-between border-t border-[#D5E0E6] pt-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-[#1E2C35]">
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

      <main
        className={
          isHomePage
            ? "w-full flex-1"
            : "mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
        }
      >
        {children}
      </main>

      <footer className="border-t border-[#D5E0E6] bg-[#EEF2F4]/80 text-[#5E717D]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-xs sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="space-y-2.5 sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#334856] text-white">
                <Plane className="h-3.5 w-3.5" />
              </span>
              <span className="font-serif-display text-xl font-semibold tracking-wide text-[#1E2C35]">
                airbooking
              </span>
            </div>
            <p className="max-w-xs leading-relaxed text-[#5E717D]">
              Calm, reliable aviation reservations backed by transactional seat protection and live AirLabs schedule telemetry.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#334856]">
              Explore
            </p>
            <ul className="space-y-1.5">
              <li>
                <Link to="/" className="hover:text-[#1E2C35]">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/flights" className="hover:text-[#1E2C35]">
                  Search Flights
                </Link>
              </li>
              <li>
                <Link to="/my-trips" className="hover:text-[#1E2C35]">
                  Trip History
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#334856]">
              Account
            </p>
            <ul className="space-y-1.5">
              <li>
                <Link to="/login" className="hover:text-[#1E2C35]">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#1E2C35]">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-[#1E2C35]">
                  Traveler Profile
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#334856]">
              Platform Notes
            </p>
            <p className="leading-relaxed text-[#5E717D]">
              Live flight telemetry sourced via AirLabs v9 with Redis caching. Checkout uses simulated payment confirmation for safe evaluation.
            </p>
          </div>
        </div>
        <div className="border-t border-[#D5E0E6]/80 py-4 text-center text-[11px] tracking-wider text-[#6E808C]">
          AIRBOOKING FLIGHT RESERVATION PLATFORM
        </div>
      </footer>
    </div>
  );
}
