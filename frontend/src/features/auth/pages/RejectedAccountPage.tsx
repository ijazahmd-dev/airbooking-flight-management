import { ShieldAlert } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { Card } from "@/components/ui/Card";

export function RejectedAccountPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card className="p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Account Application Rejected
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {email ? (
            <>
              The registration request for{" "}
              <span className="font-medium text-slate-900">{email}</span> was not approved.
            </>
          ) : (
            "Your account registration was not approved by an administrator."
          )}{" "}
          Please contact platform support if you believe this was done in error.
        </p>

        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Return to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}

