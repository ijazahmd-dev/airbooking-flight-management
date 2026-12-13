import { LogOut } from "lucide-react";
import { useEffect } from "react";

import { Button } from "@/components/ui/Button";

interface LogoutConfirmModalProps {
  isOpen: boolean;
  email: string;
  isLoggingOut: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function LogoutConfirmModal({
  isOpen,
  email,
  isLoggingOut,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoggingOut) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isLoggingOut, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        <div className="flex items-start gap-3.5 border-b border-[#E6EDF1] bg-[#F8FAFB] p-5 sm:p-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D5E0E6] bg-white text-[#334856]">
            <LogOut className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
              Account
            </span>
            <h2
              id="logout-confirm-title"
              className="font-serif-display text-xl font-semibold text-[#1E2C35] sm:text-2xl"
            >
              Log Out of AirBooking?
            </h2>
          </div>
        </div>

        <div className="space-y-3 p-5 text-sm text-[#506573] sm:p-6">
          <p>
            Are you sure you want to log out of your account{" "}
            {email ? (
              <span className="break-all font-semibold text-[#1E2C35]">({email})</span>
            ) : null}
            ?
          </p>
          <p className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-3 text-xs leading-relaxed text-[#5E717D]">
            You can sign back in anytime to manage your bookings, check flight updates, or reserve new trips.
          </p>

          <div className="flex flex-col-reverse gap-2.5 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              className="w-full rounded-full px-5 sm:w-auto"
              disabled={isLoggingOut}
              onClick={onCancel}
            >
              Stay Logged In
            </Button>
            <Button
              type="button"
              className="w-full rounded-full px-5 sm:w-auto"
              isLoading={isLoggingOut}
              onClick={() => void onConfirm()}
            >
              Yes, Log Out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
