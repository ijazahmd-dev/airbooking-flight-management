import { CheckCircle2, ShieldAlert } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/Button";
import type { AdminUser } from "../types/admin.types";

export interface PendingUserDecision {
  user: AdminUser;
  action: "approve" | "reject";
}

interface UserApprovalConfirmModalProps {
  decision: PendingUserDecision | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function UserApprovalConfirmModal({
  decision,
  isSubmitting,
  onClose,
  onConfirm,
}: UserApprovalConfirmModalProps) {
  useEffect(() => {
    if (!decision) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [decision, isSubmitting, onClose]);

  if (!decision) return null;

  const isApprove = decision.action === "approve";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-decision-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        <div className="flex items-start gap-3.5 border-b border-[#E6EDF1] bg-[#F8FAFB] p-5 sm:p-6">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${
              isApprove
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-600"
            }`}
          >
            {isApprove ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <ShieldAlert className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Account Review
            </span>
            <h2
              id="user-decision-title"
              className="font-serif-display text-xl font-semibold text-[#1E2C35] sm:text-2xl"
            >
              {isApprove ? "Approve User Account?" : "Reject User Account?"}
            </h2>
          </div>
        </div>

        <div className="space-y-3 p-5 text-sm text-[#506573] sm:p-6">
          <p>
            <span className="font-semibold text-[#1E2C35]">
              {decision.user.first_name} {decision.user.last_name}
            </span>{" "}
            <span className="break-all text-xs text-[#6E808C]">({decision.user.email})</span>
          </p>
          <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3 text-xs leading-relaxed text-[#5E717D]">
            {isApprove
              ? "Approving this account grants JWT sign-in access and dispatches an activation email notification via Celery."
              : "Rejecting this registration blocks sign-in access for this account."}
          </p>

          <div className="flex flex-col-reverse gap-2.5 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={isApprove ? "primary" : "danger"}
              className="w-full rounded-full px-5 sm:w-auto"
              isLoading={isSubmitting}
              onClick={() => void onConfirm()}
            >
              {isApprove ? "Confirm Approval" : "Confirm Rejection"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
