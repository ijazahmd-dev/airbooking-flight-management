import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function RejectedAccountPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="mx-auto max-w-xl py-8 sm:py-12">
      <section className="overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-xs">
        <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-8 text-center sm:px-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            Registration Status
          </span>
          <h1 className="font-serif-display mt-1 text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
            Account Application Rejected
          </h1>
        </div>

        <div className="space-y-6 p-6 text-center sm:p-8">
          <p className="text-sm leading-relaxed text-[#506573]">
            {email ? (
              <>
                The registration request for{" "}
                <span className="break-all font-semibold text-[#1E2C35]">{email}</span>{" "}
                was not approved.
              </>
            ) : (
              "Your account registration was not approved by an administrator."
            )}{" "}
            Please contact platform support if you believe this was done in error.
          </p>

          <div className="flex justify-center pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-5 py-2.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
