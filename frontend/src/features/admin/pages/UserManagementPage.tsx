import { Check, Search, Users, X } from "lucide-react";
import { useState } from "react";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { ApprovalStatus, UserRole } from "@/features/auth/types/auth.types";
import {
  useAllUsers,
  useApproveUserMutation,
  useRejectUserMutation,
} from "../hooks/useAdminUsers";

export function UserManagementPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "">("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [activeUserId, setActiveUserId] = useState<string | null>(null);

  const { data, isLoading, isError } = useAllUsers({
    page,
    search,
    approval_status: statusFilter,
    role: roleFilter,
  });

  const approveMutation = useApproveUserMutation();
  const rejectMutation = useRejectUserMutation();

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  const handleAction = async (userId: string, action: "approve" | "reject") => {
    setActiveUserId(userId);
    try {
      if (action === "approve") {
        await approveMutation.mutateAsync(userId);
      } else {
        await rejectMutation.mutateAsync(userId);
      }
    } finally {
      setActiveUserId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-sm text-slate-600">
            Browse all registered accounts, filter by approval status or role, and process pending requests.
          </p>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </div>

          <select
            aria-label="Filter by approval status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ApprovalStatus | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Approval Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as UserRole | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
          >
            <option value="">All Roles</option>
            <option value="USER">User</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading user accounts...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            Failed to load user accounts.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">
              No matching users found
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Name</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Approval</th>
                    <th className="px-6 py-3">Active</th>
                    <th className="px-6 py-3">Joined</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {data.results.map((account) => {
                    const isPendingUser =
                      account.approval_status === "PENDING" &&
                      account.role !== "ADMIN" &&
                      account.is_active;
                    const busy =
                      activeUserId === account.id &&
                      (approveMutation.isPending || rejectMutation.isPending);

                    return (
                      <tr key={account.id} className="hover:bg-slate-50/75">
                        <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                          {account.first_name} {account.last_name}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                          {account.email}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <RoleBadge role={account.role} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <ApprovalStatusBadge status={account.approval_status} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                          {account.is_active ? "Yes" : "No"}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                          {new Date(account.date_joined).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          {isPendingUser ? (
                            <div className="inline-flex items-center gap-2">
                              <Button
                                size="sm"
                                isLoading={busy && approveMutation.isPending}
                                disabled={busy}
                                onClick={() => void handleAction(account.id, "approve")}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                isLoading={busy && rejectMutation.isPending}
                                disabled={busy}
                                onClick={() => void handleAction(account.id, "reject")}
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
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
              <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
                <span>
                  Page {page} of {totalPages} ({data.count} users)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!data.previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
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
      </Card>
    </div>
  );
}

