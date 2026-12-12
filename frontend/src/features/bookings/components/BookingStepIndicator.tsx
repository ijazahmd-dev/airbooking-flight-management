import { Check } from "lucide-react";

interface BookingStepIndicatorProps {
  currentStep: 1 | 2 | 3;
}

const STEPS = [
  { step: 1, label: "Reserve Seats" },
  { step: 2, label: "Secure Payment" },
  { step: 3, label: "E-Ticket & Receipt" },
] as const;

export function BookingStepIndicator({ currentStep }: BookingStepIndicatorProps) {
  return (
    <nav
      aria-label="Booking progress"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5E0E6] bg-white px-5 py-3.5 text-xs shadow-xs sm:px-6"
    >
      <div className="flex flex-wrap items-center gap-3 sm:gap-5">
        {STEPS.map((item, idx) => {
          const isDone = item.step < currentStep;
          const isActive = item.step === currentStep;
          return (
            <div key={item.step} className="flex items-center gap-2.5 sm:gap-4">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                    isActive
                      ? "bg-[#334856] text-white"
                      : isDone
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-[#F3F6F8] text-[#7C9BAE]"
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : `0${item.step}`}
                </span>
                <span
                  className={`font-medium ${
                    isActive
                      ? "font-semibold text-[#1E2C35]"
                      : isDone
                        ? "text-[#4D616E]"
                        : "text-[#8499A6]"
                  }`}
                >
                  {item.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <span
                  className="hidden h-px w-8 bg-[#D5E0E6] sm:inline-block"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>

      <span className="hidden text-[11px] font-medium uppercase tracking-[0.14em] text-[#7C9BAE] md:inline">
        Step 0{currentStep} of 03
      </span>
    </nav>
  );
}
