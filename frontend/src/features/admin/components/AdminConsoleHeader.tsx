import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

interface AdminConsoleHeaderProps {
  kicker?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

const ADMIN_TABS = [
  { to: "/admin/dashboard", label: "Overview", end: true },
  { to: "/admin/users", label: "Users", end: true },
  { to: "/admin/flights", label: "Flights", end: true },
  { to: "/admin/bookings", label: "Bookings", end: true },
  { to: "/admin/reviews", label: "Reviews", end: true },
  { to: "/admin/notifications", label: "Notifications", end: true },
];

export function AdminConsoleHeader({
  kicker = "Operations Console",
  title,
  description,
  actions,
}: AdminConsoleHeaderProps) {
  return (
    <div className="space-y-4">
      {/* Unified Admin Sub-Navigation Strip */}
      <nav
        aria-label="Admin sections"
        className="flex flex-wrap items-center gap-1 rounded-2xl border border-[#D5E0E6] bg-white p-1.5 shadow-xs sm:inline-flex"
      >
        {ADMIN_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `rounded-xl px-3 py-1.5 text-xs font-medium transition-colors sm:px-3.5 ${
                isActive
                  ? "bg-[#334856] text-white shadow-xs"
                  : "text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      {/* Editorial Header & Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6EDF1] pb-5">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            {kicker}
          </span>
          <h1 className="font-serif-display text-2xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm text-[#506573]">{description}</p>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}

