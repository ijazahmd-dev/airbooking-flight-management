import { Clock } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { Card } from "@/components/ui/Card";

export function PendingApprovalPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="mx-auto max-w-lg py-10">
      <Card className="p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <Clock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Account Pending Approval
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {email ? (
            <>
              Your registration for <span className="font-medium text-slate-900">{email}</span>{" "}
              is currently awaiting administrator review.
            </>
          ) : (
            "Your account registration is currently awaiting administrator review."
          )}{" "}
          Once approved, an activation notification will be sent and you will be able to sign in.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            Back to Sign In
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Register Another Account
          </Link>
        </div>
      </Card>
    </div>
  );
}

