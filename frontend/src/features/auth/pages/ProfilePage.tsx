import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { parseApiError } from "@/utils/apiError";
import { formatDateShort } from "@/utils/formatters";

const profileSchema = z.object({
  first_name: z.string().trim().min(1, "First name cannot be empty."),
  last_name: z.string().trim().min(1, "Last name cannot be empty."),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user, updateMe, isAdmin } = useAuth();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: user?.first_name ?? "",
      last_name: user?.last_name ?? "",
    },
  });

  useEffect(() => {
    if (user) {
      reset({ first_name: user.first_name, last_name: user.last_name });
    }
  }, [user, reset]);

  const mutation = useMutation({
    mutationFn: updateMe,
    onSuccess: (updated) => {
      reset({ first_name: updated.first_name, last_name: updated.last_name });
      toast.success("Profile updated successfully.");
    },
    onError: (err) => {
      const parsed = parseApiError(err, "Failed to update profile.");
      toast.error(parsed.message);
    },
  });

  if (!user) return null;

  const initials = `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase() || "AB";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isAdmin ? "/admin/dashboard" : "/dashboard"}
          className="inline-flex items-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>

        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
          Account Preferences
        </span>
      </div>

      {/* Editorial Header */}
      <div className="border-b border-[#E6EDF1] pb-5">
        <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
          Traveler Profile
        </h1>
        <p className="mt-1 text-sm text-[#506573]">
          Manage your display name, review account privileges, and inspect session verification status.
        </p>
      </div>

      {/* Two-Column Settings Dossier */}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        {/* Left Identity Summary Rail */}
        <aside className="min-w-0 space-y-5 lg:col-span-1">
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] p-5 text-center sm:p-6">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#334856] font-serif-display text-2xl font-semibold tracking-wider text-white shadow-xs">
                {initials}
              </div>
              <h2 className="font-serif-display mt-3.5 text-2xl font-semibold text-[#1E2C35]">
                {user.first_name} {user.last_name}
              </h2>
              <p className="mt-0.5 break-all text-xs text-[#5E717D]">
                {user.email}
              </p>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <RoleBadge role={user.role} />
                <ApprovalStatusBadge status={user.approval_status} />
              </div>
            </div>

            <dl className="space-y-3.5 p-6 text-xs">
              <div className="flex items-center justify-between">
                <dt className="inline-flex items-center gap-1.5 text-[#5E717D]">
                  <Calendar className="h-3.5 w-3.5 text-[#7C9BAE]" />
                  Member Since
                </dt>
                <dd className="font-semibold text-[#1E2C35]">
                  {formatDateShort(user.date_joined)}
                </dd>
              </div>

              <div className="flex items-center justify-between border-t border-[#E6EDF1] pt-3">
                <dt className="text-[#5E717D]">Verification</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approved Account
                </dd>
              </div>

              <div className="border-t border-[#E6EDF1] pt-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
                  Account UUID
                </dt>
                <dd className="mt-1 break-all rounded-lg border border-[#E6EDF1] bg-[#FAFBFB] px-2.5 py-1.5 font-mono text-[11px] text-[#506573]">
                  {user.id}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-2 rounded-2xl border border-[#D5E0E6] bg-white p-5 shadow-xs">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C7A8C]">
              Quick Links
            </p>
            {!isAdmin && (
              <Link
                to="/my-trips"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D5E0E6] bg-white px-4 py-2 text-xs font-medium text-[#334856] transition hover:bg-[#EEF2F4]"
              >
                <Briefcase className="h-3.5 w-3.5 text-[#5C7A8C]" />
                View My Trips
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin/dashboard"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D5E0E6] bg-[#334856] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#273843]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Open Admin Console
              </Link>
            )}
          </section>
        </aside>

        {/* Right Forms & Governance Panel */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-[#1E2C35]">
                Personal Details
              </h2>
              <p className="mt-0.5 text-xs text-[#5E717D]">
                Update your legal name used across reservations and e-ticket receipts.
              </p>
            </div>

            <form
              onSubmit={handleSubmit((values) => mutation.mutate(values))}
              className="space-y-5 p-4 sm:p-6"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-first-name"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                  >
                    First name
                  </label>
                  <input
                    id="profile-first-name"
                    type="text"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1E2C35] transition focus:bg-white focus:outline-none focus:ring-2 ${
                      errors.first_name
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                        : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
                    }`}
                    {...register("first_name")}
                  />
                  {errors.first_name?.message && (
                    <p className="text-xs text-rose-600">
                      {errors.first_name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-last-name"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                  >
                    Last name
                  </label>
                  <input
                    id="profile-last-name"
                    type="text"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1E2C35] transition focus:bg-white focus:outline-none focus:ring-2 ${
                      errors.last_name
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                        : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
                    }`}
                    {...register("last_name")}
                  />
                  {errors.last_name?.message && (
                    <p className="text-xs text-rose-600">
                      {errors.last_name.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-email-readonly"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Login Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="profile-email-readonly"
                    type="email"
                    value={user.email}
                    disabled
                    readOnly
                    className="block w-full rounded-xl border border-[#E6EDF1] bg-[#F3F6F8] py-2.5 pl-10 pr-28 text-sm text-[#5E717D]"
                  />
                  <span className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#5C7A8C] ring-1 ring-[#D5E0E6]">
                    <Lock className="h-2.5 w-2.5" />
                    Immutable
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6EDF1] pt-5">
                <p className="text-xs text-[#6E808C]">
                  {isDirty
                    ? "You have unsaved changes to your name."
                    : "Your profile details are up to date."}
                </p>
                <div className="flex items-center gap-2.5">
                  {isDirty && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-full px-4"
                      disabled={mutation.isPending}
                      onClick={() =>
                        reset({
                          first_name: user.first_name,
                          last_name: user.last_name,
                        })
                      }
                    >
                      Discard
                    </Button>
                  )}
                  <Button
                    type="submit"
                    className="rounded-full px-6"
                    isLoading={mutation.isPending}
                    disabled={!isDirty}
                  >
                    Save Changes
                  </Button>
                </div>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#D5E0E6] bg-white shadow-xs">
            <div className="border-b border-[#E6EDF1] bg-[#F8FAFB] px-4 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-[#1E2C35]">
                Security &amp; Account Governance
              </h2>
            </div>

            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs">
                <p className="font-semibold text-[#1E2C35]">
                  Role &amp; Approval Enforcement
                </p>
                <p className="mt-1 leading-relaxed text-[#5E717D]">
                  Account roles and approval statuses are controlled strictly on the backend by authorized administrators and cannot be escalated from client requests.
                </p>
              </div>
              <div className="rounded-xl border border-[#E6EDF1] bg-[#FAFBFB] p-4 text-xs">
                <p className="font-semibold text-[#1E2C35]">
                  Token &amp; Cookie Hygiene
                </p>
                <p className="mt-1 leading-relaxed text-[#5E717D]">
                  Your short-lived access token lives strictly in React memory while refresh rotation runs through CSRF-protected HttpOnly cookies.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
