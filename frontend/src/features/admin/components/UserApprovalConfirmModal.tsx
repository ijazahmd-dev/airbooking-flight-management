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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isApprove
                ? "bg-emerald-50 text-emerald-600"
                : "bg-rose-50 text-rose-600"
            }`}
          >
            {isApprove ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <ShieldAlert className="h-5 w-5" />
            )}
          </div>
          <div className="space-y-2">
            <h2
              id="user-decision-title"
              className="text-base font-bold text-slate-900"
            >
              {isApprove ? "Approve User Account?" : "Reject User Account?"}
            </h2>
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">
                {decision.user.first_name} {decision.user.last_name}
              </span>{" "}
              ({decision.user.email})
            </p>
            <p className="text-xs leading-relaxed text-slate-500">
              {isApprove
                ? "Approving this account grants JWT sign-in access and queues an activation email notification via Celery."
                : "Rejecting this registration blocks sign-in access for this account."}
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={isApprove ? "primary" : "danger"}
            isLoading={isSubmitting}
            onClick={() => void onConfirm()}
          >
            {isApprove ? "Confirm Approval" : "Confirm Rejection"}
          </Button>
        </div>
      </div>
    </div>
  );
}

