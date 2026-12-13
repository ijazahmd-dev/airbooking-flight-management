import { LogOut, Menu, Plane, ShieldCheck, UserCircle2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { RoleBadge } from "@/components/shared/StatusBadge";
import { useAuth } from "@/features/auth/context/AuthContext";
import { JourneyFeedbackPrompt } from "@/features/reviews/components/JourneyFeedbackPrompt";
import { LogoutConfirmModal } from "./LogoutConfirmModal";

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
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const primaryNavItems: NavItem[] = isAuthenticated && isApproved && isAdmin
    ? [
        { to: "/flights", label: "Flights" },
        { to: "/admin/dashboard", label: "Dashboard" },
        { to: "/admin/users", label: "User Management" },
        { to: "/admin/flights", label: "Flight Management" },
        { to: "/admin/bookings", label: "Booking Management" },
        { to: "/admin/reviews", label: "Reviews" },
        { to: "/admin/notifications", label: "Notifications" },
      ]
    : [
        { to: "/", label: "Home" },
        { to: "/flights", label: "Flights" },
        ...(isAuthenticated && isApproved
          ? [
              { to: "/my-trips", label: "My Trips" },
              { to: "/dashboard", label: "Dashboard" },
            ]
          : []),
      ];

  const mobileNavItems: NavItem[] =
    isAuthenticated && isApproved
      ? [...primaryNavItems, { to: "/profile", label: "Profile" }]
      : [
          ...primaryNavItems,
          { to: "/login", label: "Sign In" },
          { to: "/register", label: "Register" },
        ];

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutConfirmOpen(false);
      toast.success("Signed out successfully.");
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
      setMobileMenuOpen(false);
    }
  };

  const desktopNavBreakpoint = isAuthenticated && isApproved && isAdmin ? "xl:flex" : "lg:flex";
  const mobileToggleBreakpoint = isAuthenticated && isApproved && isAdmin ? "xl:hidden" : "lg:hidden";

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#F6F8F9] text-[#1E2C35]">
      {/* Architectural Micro Utility Strip */}
      <div className="hidden border-b border-[#D5E0E6]/80 bg-[#EAF0F4]/90 text-[10px] font-medium uppercase tracking-[0.2em] text-[#536875] sm:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 sm:px-6 lg:px-8">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600/80" />
            Live AirLabs Schedule Telemetry
          </span>
          <span>Atomic Seat Locking • Curated Aviation Reserve</span>
        </div>
      </div>

      {/* Elevated Scroll-Aware Frosted Glass Navbar */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          isScrolled
            ? "border-b border-[#C9D6DE] bg-[#F6F8F9]/92 shadow-[0_8px_30px_rgba(51,72,86,0.08)] backdrop-blur-xl"
            : "border-b border-[#D5E0E6]/75 bg-[#F6F8F9]/75 backdrop-blur-lg"
        }`}
      >
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:gap-4 sm:px-6 lg:px-8">
          {/* Brand Crest & Wordmark */}
          <Link
            to={isAuthenticated && isApproved && isAdmin ? "/admin/dashboard" : "/"}
            className="group flex shrink-0 items-center gap-2.5 text-[#1E2C35] sm:gap-3"
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#334856] to-[#527082] text-white shadow-sm ring-1 ring-[#334856]/20 transition-transform duration-200 group-hover:scale-105 sm:h-10 sm:w-10">
              <Plane className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif-display text-xl font-semibold tracking-wide text-[#1E2C35] sm:text-2xl">
                airbooking
              </span>
              <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.22em] text-[#6A7F8C] sm:text-[9px] sm:tracking-[0.24em]">
                Aviation Reserve
              </span>
            </span>
          </Link>

          {/* Centered Frosted Pill Navigation Capsule */}
          <nav
            aria-label="Primary navigation"
            className={`hidden items-center gap-1 rounded-full border border-[#D5E0E6]/90 bg-white/75 p-1 shadow-xs backdrop-blur-md ${desktopNavBreakpoint}`}
          >
            {primaryNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-wide transition-all duration-200 ${
                    isActive
                      ? "bg-[#334856] text-white shadow-xs"
                      : "text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Account / Auth Action Cluster */}
          <div className={`hidden shrink-0 items-center gap-2.5 ${desktopNavBreakpoint}`}>
            {isAuthenticated && user ? (
              <div className="flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white/85 py-1 pl-3 pr-1.5 shadow-xs backdrop-blur-md">
                <NavLink
                  to="/profile"
                  title="Traveler Profile"
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-full px-2 py-1 text-xs transition-colors ${
                      isActive
                        ? "bg-[#E6EEF2] text-[#1E2C35]"
                        : "text-[#4D616E] hover:text-[#1E2C35]"
                    }`
                  }
                >
                  {isAdmin ? (
                    <ShieldCheck className="h-4 w-4 text-[#334856]" />
                  ) : (
                    <UserCircle2 className="h-4 w-4 text-[#5C7A8C]" />
                  )}
                  <span className="font-semibold text-[#1E2C35]">
                    {user.first_name}
                  </span>
                  <RoleBadge role={user.role} />
                </NavLink>

                <span className="h-4 w-px bg-[#D5E0E6]" aria-hidden="true" />

                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#4D616E] transition-colors hover:bg-[#EEF2F4] hover:text-[#1E2C35] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <NavLink
                  to="/login"
                  className={({ isActive }) =>
                    `rounded-full px-4 py-2 text-[13px] font-medium tracking-wide transition-colors ${
                      isActive
                        ? "bg-[#E6EEF2] text-[#1E2C35]"
                        : "text-[#334856] hover:bg-white/80 hover:text-[#1E2C35]"
                    }`
                  }
                >
                  Sign In
                </NavLink>
                <NavLink
                  to="/register"
                  className="rounded-full border border-[#334856] bg-[#334856] px-4 py-2 text-[13px] font-medium tracking-wide text-white shadow-xs transition-colors hover:bg-[#273843]"
                >
                  Register
                </NavLink>
              </div>
            )}
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className={`inline-flex items-center justify-center rounded-full border border-[#D5E0E6] bg-white/80 p-2 text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35] ${mobileToggleBreakpoint}`}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className={`border-t border-[#D5E0E6] bg-[#F6F8F9]/95 px-4 py-4 backdrop-blur-xl ${mobileToggleBreakpoint}`}>
            <nav className="flex flex-col gap-1.5">
              {mobileNavItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#334856] text-white"
                        : "text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {isAuthenticated && user && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D5E0E6] bg-white p-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
                    <span className="truncate font-medium text-[#1E2C35]">
                      {user.email}
                    </span>
                    <RoleBadge role={user.role} />
                  </div>
                  <button
                    type="button"
                    disabled={loggingOut}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#C9D6DE] bg-[#F6F8F9] px-3 py-1 text-xs font-medium text-[#1E2C35] hover:bg-[#EEF2F4]"
                  >
                    <LogOut className="h-3 w-3" />
                    Logout
                  </button>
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

      <JourneyFeedbackPrompt />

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
              {isAuthenticated && isApproved && isAdmin ? (
                <>
                  <li>
                    <Link to="/admin/dashboard" className="hover:text-[#1E2C35]">
                      Admin Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link to="/flights" className="hover:text-[#1E2C35]">
                      Flights Directory
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/flights" className="hover:text-[#1E2C35]">
                      Flight Management
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/bookings" className="hover:text-[#1E2C35]">
                      Booking Management
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/reviews" className="hover:text-[#1E2C35]">
                      Review Moderation
                    </Link>
                  </li>
                  <li>
                    <Link to="/admin/notifications" className="hover:text-[#1E2C35]">
                      Email Notifications
                    </Link>
                  </li>
                </>
              ) : (
                <>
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
                </>
              )}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#334856]">
              Account
            </p>
            <ul className="space-y-1.5">
              <li>
                <Link to="/login" className="hover:text-[#1E2C35]">
                  Member Sign In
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

      <LogoutConfirmModal
        isOpen={logoutConfirmOpen}
        email={user?.email ?? ""}
        isLoggingOut={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
