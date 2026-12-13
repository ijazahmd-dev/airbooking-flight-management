import { Check, Lock, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { formatCurrency } from "@/utils/formatters";

export type AuthorizationStage =
  | "encrypting"
  | "verifying"
  | "confirming"
  | "authorized";

interface PaymentAuthorizationModalProps {
  isOpen: boolean;
  stage: AuthorizationStage;
  amount: string;
  bookingReference: string;
  routeLabel: string;
  instrumentLabel: string;
}

const STAGE_COPY: Record<
  AuthorizationStage,
  {
    title: string;
    subtitle: string;
    stepLabel: string;
  }
> = {
  encrypting: {
    title: "Processing Payment",
    subtitle: "Connecting securely to your payment provider...",
    stepLabel: "Step 1 of 3",
  },
  verifying: {
    title: "Verifying Payment",
    subtitle: "Waiting for bank confirmation...",
    stepLabel: "Step 2 of 3",
  },
  confirming: {
    title: "Confirming Booking",
    subtitle: "Securing your seats and preparing your e-ticket...",
    stepLabel: "Step 3 of 3",
  },
  authorized: {
    title: "Payment Successful!",
    subtitle: "Your flight booking is confirmed.",
    stepLabel: "Completed",
  },
};

export function PaymentAuthorizationModal({
  isOpen,
  stage,
  amount,
  bookingReference,
  routeLabel,
  instrumentLabel,
}: PaymentAuthorizationModalProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(1);

  useEffect(() => {
    if (!isOpen) {
      setElapsedSeconds(1);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.max(1, Math.ceil((Date.now() - startedAt) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const isSuccess = stage === "authorized";
  const copy = STAGE_COPY[stage];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2C35]/60 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl border border-[#D5E0E6] bg-white shadow-xl">
        {/* Top Merchant Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 text-xs sm:px-6">
          <div>
            <p className="font-semibold text-[#1E2C35]">AirBooking Checkout</p>
            <p className="text-[11px] text-[#6E808C]">
              {routeLabel} &bull;{" "}
              <span className="font-mono">{bookingReference}</span>
            </p>
          </div>
          <p className="font-serif-display text-2xl font-semibold tabular-nums text-[#1E2C35]">
            {formatCurrency(amount)}
          </p>
        </div>

        {/* Centered Google Pay-Style Rounding Processing Circle */}
        <div className="flex flex-col items-center px-6 py-8 text-center">
          <div className="relative flex h-24 w-24 items-center justify-center">
            {isSuccess ? (
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-emerald-200 bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70 transition-all duration-300">
                <Check className="h-9 w-9" strokeWidth={2.5} />
              </div>
            ) : (
              <>
                {/* Outer Subtle Track */}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-4 border-[#E6EDF1]"
                />
                {/* Rotating Primary Arc */}
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-[#334856] border-r-[#5C7A8C]"
                  style={{ animationDuration: "0.9s" }}
                />
                {/* Center Emblem & Timer */}
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[#F8FAFB] text-[#334856]">
                  <Lock className="h-5 w-5" />
                  <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-[#5C7A8C]">
                    {elapsedSeconds}s
                  </span>
                </div>
              </>
            )}
          </div>

          <span className="mt-5 rounded-full border border-[#E6EDF1] bg-[#FAFBFB] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5C7A8C]">
            {copy.stepLabel}
          </span>

          <h2
            id="payment-auth-title"
            className="font-serif-display mt-2.5 text-3xl font-semibold text-[#1E2C35]"
          >
            {copy.title}
          </h2>

          <p className="mt-1.5 text-xs leading-relaxed text-[#5E717D]">
            {copy.subtitle}
          </p>

          <div className="mt-5 flex w-full items-center justify-between gap-3 rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] px-4 py-2.5 text-xs">
            <span className="shrink-0 text-[#6E808C]">Paying with</span>
            <span className="min-w-0 truncate font-semibold text-[#1E2C35]">
              {instrumentLabel}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#6E808C]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Please wait &mdash; do not close or refresh this page.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
