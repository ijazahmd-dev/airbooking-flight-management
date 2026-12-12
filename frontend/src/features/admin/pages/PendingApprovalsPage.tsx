import { Check, Clock, Search, X } from "lucide-react";
import { useState } from "react";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { formatDateShort } from "@/utils/formatters";
import { AdminConsoleHeader } from "../components/AdminConsoleHeader";
import {
  UserApprovalConfirmModal,
  type PendingUserDecision,
} from "../components/UserApprovalConfirmModal";
import {
  useApproveUserMutation,
  usePendingUsers,
  useRejectUserMutation,
} from "../hooks/useAdminUsers";

export function PendingApprovalsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState<PendingUserDecision | null>(null);

  const { data, isLoading, isError } = usePendingUsers({ page, search });
  const approveMutation = useApproveUserMutation();
  const rejectMutation = useRejectUserMutation();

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

  const totalPages = data ? Math.max(1, Math.ceil(data.count / 10)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <AdminConsoleHeader
        kicker="Registration Review"
        title="Pending User Approvals"
        description="Review new account applications. Approved users receive an activation email notification and gain login privileges."
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name or email..."
              className="w-full rounded-full border border-[#D5E0E6] bg-white py-2 pl-10 pr-4 text-xs text-[#1E2C35] placeholder:text-[#9AAAB5] focus:border-[#5C7A8C] focus:outline-none focus:ring-2 focus:ring-[#D5E0E6]"
            />
          </div>
        }
      />

      <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-[#F3F6F8]"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-700">
            Failed to load pending users. Please try again.
          </div>
        ) : !data || data.results.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-[#FAFBFB] text-[#7C9BAE]">
              <Clock className="h-6 w-6" />
            </div>
            <p className="font-serif-display text-2xl font-semibold text-[#1E2C35]">
              No pending registrations
            </p>
            <p className="text-xs text-[#6E808C]">
              All user registration requests have been reviewed.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E6EDF1] text-left text-sm">
                <thead className="bg-[#F8FAFB] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  <tr>
                    <th className="px-6 py-3.5">Applicant</th>
                    <th className="px-6 py-3.5">Email</th>
                    <th className="px-6 py-3.5">Role</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Registered</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EDF1] bg-white">
                  {data.results.map((applicant) => {
                    const initials =
                      `${applicant.first_name?.[0] ?? ""}${applicant.last_name?.[0] ?? ""}`.toUpperCase() ||
                      "U";
                    return (
                      <tr key={applicant.id} className="hover:bg-[#FAFBFB]">
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F4] text-xs font-semibold text-[#334856]">
                              {initials}
                            </span>
                            <span className="font-semibold text-[#1E2C35]">
                              {applicant.first_name} {applicant.last_name}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-xs text-[#506573]">
                          {applicant.email}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <RoleBadge role={applicant.role} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <ApprovalStatusBadge status={applicant.approval_status} />
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-xs text-[#6E808C]">
                          {formatDateShort(applicant.date_joined)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              className="rounded-full px-3.5"
                              onClick={() =>
                                setDecision({ user: applicant, action: "approve" })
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
                                setDecision({ user: applicant, action: "reject" })
                              }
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
              <div className="flex items-center justify-between border-t border-[#E6EDF1] bg-[#F8FAFB] px-6 py-3.5 text-xs text-[#5E717D]">
                <span>
                  Page <span className="font-semibold text-[#1E2C35]">{page}</span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1E2C35]">
                    {totalPages}
                  </span>{" "}
                  ({data.count} pending)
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
