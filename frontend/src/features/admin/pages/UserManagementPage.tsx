import { Check, RotateCcw, Search, Users, X } from "lucide-react";
import { useState } from "react";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import type { ApprovalStatus, UserRole } from "@/features/auth/types/auth.types";
import { formatDateShort } from "@/utils/formatters";
import { AdminConsoleHeader } from "../components/AdminConsoleHeader";
import {
  UserApprovalConfirmModal,
  type PendingUserDecision,
} from "../components/UserApprovalConfirmModal";
import {
  useAllUsers,
  useApproveUserMutation,
  useRejectUserMutation,
} from "../hooks/useAdminUsers";

const STATUS_TABS: Array<{ label: string; value: ApprovalStatus | "" }> = [
  { label: "All Users", value: "" },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
];

export function UserManagementPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "">("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [decision, setDecision] = useState<PendingUserDecision | null>(null);

  const { data, isLoading, isError } = useAllUsers({
    page,
    search,
    approval_status: statusFilter,
    role: roleFilter,
  });

  const approveMutation = useApproveUserMutation();
  const rejectMutation = useRejectUserMutation();

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  const handleConfirmDecision = async () => {
    if (!decision) return;
    try {
      if (decision.action === "approve") {
        await approveMutation.mutateAsync(decision.user.id);
      } else {
        await rejectMutation.mutateAsync(decision.user.id);
      }
      setDecision(null);
    } catch {
      // Handled by mutation toast
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setRoleFilter("");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminConsoleHeader
        kicker="Directory & Access Control"
        title="User Management"
        description="Browse all registered accounts, filter by approval state or role, and authorize pending registrations."
      />

      {/* Status Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#334856] bg-[#334856] text-white"
                  : "border-[#D5E0E6] bg-white text-[#4D616E] hover:bg-[#EEF2F4] hover:text-[#1E2C35]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <section className="rounded-2xl border border-[#D5E0E6] bg-white p-4 shadow-xs sm:p-5">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="admin-users-search"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Search User
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
              <input
                id="admin-users-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name or email..."
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] py-2 pl-9 pr-3 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-users-status"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Approval Status
            </label>
            <select
              id="admin-users-status"
              aria-label="Filter by approval status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as ApprovalStatus | "");
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            >
              <option value="">All Approval Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-users-role"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]"
            >
              Role Privilege
            </label>
            <div className="flex gap-2">
              <select
                id="admin-users-role"
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as UserRole | "");
                  setPage(1);
                }}
                className="w-full rounded-xl border border-[#D5E0E6] bg-[#FAFBFB] px-3 py-2 text-sm text-[#1E2C35] focus:border-[#5C7A8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
              >
                <option value="">All Roles</option>
                <option value="USER">User</option>
                <option value="ADMIN">Admin</option>
              </select>
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl px-3"
                onClick={handleResetFilters}
                title="Reset filters"
              >
                <RotateCcw className="h-4 w-4 text-[#5C7A8C]" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Users Table */}
      <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Failed to load user accounts.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <Users className="h-6 w-6" />
            </div>
            <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
              No matching users found
            </p>
            <p className="text-xs text-[#6E808C]">
              Adjust your search query or status filters to view other accounts.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-[#E6EDF1] md:hidden">
              {data.results.map((account) => {
                const isPendingUser =
                  account.approval_status === "PENDING" &&
                  account.role !== "ADMIN" &&
                  account.is_active;
                const initials =
                  `${account.first_name?.[0] ?? ""}${account.last_name?.[0] ?? ""}`.toUpperCase() ||
                  "U";

                return (
                  <div key={account.id} className="space-y-3 p-4 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F4] text-xs font-semibold text-[#334856]">
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1E2C35]">
                            {account.first_name} {account.last_name}
                          </p>
                          <p className="break-all text-[#506573]">
                            {account.email}
                          </p>
                        </div>
                      </div>
                      <RoleBadge role={account.role} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ApprovalStatusBadge status={account.approval_status} />
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            account.is_active ? "text-emerald-700" : "text-[#6E808C]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              account.is_active ? "bg-emerald-600" : "bg-[#9CB5C4]"
                            }`}
                          />
                          {account.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <span className="text-[#6E808C]">
                        Joined {formatDateShort(account.date_joined)}
                      </span>
                    </div>

                    {isPendingUser && (
                      <div className="flex flex-wrap gap-2 border-t border-[#F0F4F6] pt-2.5">
                        <Button
                          size="sm"
                          className="flex-1 rounded-full px-3.5"
                          onClick={() =>
                            setDecision({ user: account, action: "approve" })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          className="flex-1 rounded-full px-3.5"
                          onClick={() =>
                            setDecision({ user: account, action: "reject" })
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-[#E6EDF1] text-left text-sm">
                <thead className="bg-[#F8FAFB] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  <tr>
                    <th className="px-6 py-3.5">User</th>
                    <th className="px-6 py-3.5">Email</th>
                    <th className="px-6 py-3.5">Role</th>
                    <th className="px-6 py-3.5">Approval</th>
                    <th className="px-6 py-3.5">Active</th>
                    <th className="px-6 py-3.5">Joined</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EDF1] bg-white">
                  {data.results.map((account) => {
                    const isPendingUser =
                      account.approval_status === "PENDING" &&
                      account.role !== "ADMIN" &&
                      account.is_active;
                    const initials =
                      `${account.first_name?.[0] ?? ""}${account.last_name?.[0] ?? ""}`.toUpperCase() ||
                      "U";

                    return (
                      <tr key={account.id} className="hover:bg-[#FAFBFB]">
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F4] text-xs font-semibold text-[#334856]">
                              {initials}
                            </span>
                            <span className="font-semibold text-[#1E2C35]">
                              {account.first_name} {account.last_name}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-xs text-[#506573]">
                          {account.email}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <RoleBadge role={account.role} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <ApprovalStatusBadge status={account.approval_status} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-xs">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              account.is_active
                                ? "text-emerald-700"
                                : "text-[#6E808C]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                account.is_active
                                  ? "bg-emerald-600"
                                  : "bg-[#9CB5C4]"
                              }`}
                            />
                            {account.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-xs text-[#6E808C]">
                          {formatDateShort(account.date_joined)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          {isPendingUser ? (
                            <div className="inline-flex items-center gap-2">
                              <Button
                                size="sm"
                                className="rounded-full px-3.5"
                                onClick={() =>
                                  setDecision({
                                    user: account,
                                    action: "approve",
                                  })
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                className="rounded-full px-3.5"
                                onClick={() =>
                                  setDecision({ user: account, action: "reject" })
                                }
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#9AAAB5]">
                              &mdash;
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {data.count > 10 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] bg-[#F8FAFB] px-4 py-3.5 text-xs text-[#5E717D] sm:px-6">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} users)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full px-4"
                    disabled={!data.next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <UserApprovalConfirmModal
        decision={decision}
        isSubmitting={approveMutation.isPending || rejectMutation.isPending}
        onClose={() => setDecision(null)}
        onConfirm={handleConfirmDecision}
      />
    </div>
  );
}
