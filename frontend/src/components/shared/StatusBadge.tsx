import type { ApprovalStatus, UserRole } from "@/features/auth/types/auth.types";

const APPROVAL_STYLES: Record<ApprovalStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
};

const ROLE_STYLES: Record<UserRole, string> = {
  ADMIN: "bg-indigo-50 text-indigo-700 border-indigo-200",
  USER: "bg-slate-100 text-slate-700 border-slate-200",
};

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${APPROVAL_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ROLE_STYLES[role]}`}
    >
      {role}
    </span>
  );
}

