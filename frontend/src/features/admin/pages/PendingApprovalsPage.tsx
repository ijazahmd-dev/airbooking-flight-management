import { Check, Clock, Search, X } from "lucide-react";
import { useState } from "react";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  useApproveUserMutation,
  usePendingUsers,
  useRejectUserMutation,
} from "../hooks/useAdminUsers";

export function PendingApprovalsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeUserId, setActiveUserId] = useState<string | null>(null);

  const { data, isLoading, isError } = usePendingUsers({ page, search });
  const approveMutation = useApproveUserMutation();
  const rejectMutation = useRejectUserMutation();

  const handleApprove = async (userId: string) => {
    setActiveUserId(userId);
    try {
      await approveMutation.mutateAsync(userId);
    } finally {
      setActiveUserId(null);
    }
  };

  const handleReject = async (userId: string) => {
    setActiveUserId(userId);
    try {
      await rejectMutation.mutateAsync(userId);
    } finally {
      setActiveUserId(null);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Pending User Approvals
          </h1>
          <p className="text-sm text-slate-600">
            Review new registrations. Approved users receive an activation email and gain login access.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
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
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading pending user registrations...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            Failed to load pending users. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <Clock className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">
              No pending registrations
            </p>
            <p className="text-xs text-slate-500">
              All user registration requests have been reviewed.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Applicant</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Registered</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {data.results.map((applicant) => {
                    const busy =
                      activeUserId === applicant.id &&
                      (approveMutation.isPending || rejectMutation.isPending);

                    return (
                      <tr key={applicant.id} className="hover:bg-slate-50/75">
                        <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                          {applicant.first_name} {applicant.last_name}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                          {applicant.email}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <RoleBadge role={applicant.role} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <ApprovalStatusBadge status={applicant.approval_status} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                          {new Date(applicant.date_joined).toLocaleDateString()}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              isLoading={busy && approveMutation.isPending}
                              disabled={busy}
                              onClick={() => void handleApprove(applicant.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={busy && rejectMutation.isPending}
                              disabled={busy}
                              onClick={() => void handleReject(applicant.id)}
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </div>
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
                  Page {page} of {totalPages} ({data.count} pending)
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

