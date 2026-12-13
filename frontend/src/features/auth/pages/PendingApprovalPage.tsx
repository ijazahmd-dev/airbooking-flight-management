import { ArrowLeft, CheckCircle2, Clock, MailCheck } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function PendingApprovalPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="mx-auto max-w-xl py-8 sm:py-12">
      <section className="overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-xs">
        <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-6 py-8 text-center sm:px-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
            <Clock className="h-7 w-7" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
            Registration Status
          </span>
          <h1 className="font-serif-display mt-1 text-3xl font-semibold text-[#1E2C35] sm:text-4xl">
            Account Pending Approval
          </h1>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <p className="text-center text-sm leading-relaxed text-[#506573]">
            {email ? (
              <>
                Your registration for{" "}
                <span className="break-all font-semibold text-[#1E2C35]">{email}</span> is
                currently awaiting administrator review.
              </>
            ) : (
              "Your account registration is currently awaiting administrator review."
            )}{" "}
            Once approved, an activation notification will be sent and you will be able to sign in.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold text-[#1E2C35]">
                  01 Application Logged
                </p>
                <p className="mt-0.5 text-[#6E808C]">
                  Your profile is queued safely with Pending status.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5C7A8C]" />
              <div>
                <p className="font-semibold text-[#1E2C35]">
                  02 Email Activation
                </p>
                <p className="mt-0.5 text-[#6E808C]">
                  Celery sends confirmation as soon as an admin approves.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full bg-[#334856] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#273843]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center rounded-full border border-[#D5E0E6] bg-white px-5 py-2.5 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
            >
              Register Another Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
