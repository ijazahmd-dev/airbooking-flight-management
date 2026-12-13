import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Plane,
  UserCheck,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { parseApiError } from "@/utils/apiError";

const registerSchema = z
  .object({
    first_name: z.string().trim().min(1, "First name is required."),
    last_name: z.string().trim().min(1, "Last name is required."),
    email: z.string().trim().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    password_confirm: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.password_confirm, {
    message: "Passwords do not match.",
    path: ["password_confirm"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const result = await registerAccount(values);
      toast.success(result.detail);
      navigate("/pending-approval", {
        replace: true,
        state: { email: result.user.email },
      });
    } catch (err) {
      const parsed = parseApiError(err, "Unable to complete registration.");
      for (const [field, msg] of Object.entries(parsed.fieldErrors)) {
        if (field in values) {
          setError(field as keyof RegisterFormValues, { message: msg });
        }
      }
      toast.error(parsed.message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl py-4 sm:py-8">
      <div className="overflow-hidden rounded-3xl border border-[#D5E0E6] bg-white shadow-sm lg:grid lg:grid-cols-12">
        {/* Atmospheric Aviation Brand Panel */}
        <aside className="relative isolate flex flex-col justify-between overflow-hidden bg-[#263844] p-6 text-white sm:p-8 lg:col-span-5 lg:p-10">
          <img
            src="/images/cabin-horizon.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-20 h-full w-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-br from-[#1E2C35]/95 via-[#2C414F]/90 to-[#3E596A]/80"
          />

          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-medium tracking-wider text-white/90 backdrop-blur-md">
              <Plane className="h-3.5 w-3.5" />
              NEW TRAVELER APPLICATION
            </div>

            <div className="space-y-2.5">
              <h2 className="font-serif-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Curated aviation access, verified by design.
              </h2>
              <p className="text-xs leading-relaxed text-[#D5E0E6]">
                Apply for a traveler profile in seconds. Every new registration enters our administrator approval queue before sign-in privileges are granted.
              </p>
            </div>
          </div>

          <ul className="mt-8 space-y-2.5 border-t border-white/15 pt-6 text-xs text-[#DCE7EE]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              Account starts with Pending review status
            </li>
            <li className="flex items-center gap-2">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              Email notification triggered upon approval
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              Atomic seat locking &amp; live telemetry tracking
            </li>
          </ul>
        </aside>

        {/* Registration Form Panel */}
        <div className="p-5 sm:p-8 lg:col-span-7 lg:p-10">
          <div className="mx-auto max-w-md space-y-6">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                Traveler Onboarding
              </span>
              <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
                Create Account
              </h1>
              <p className="text-xs text-[#5E717D]">
                New accounts require administrator approval before sign-in.
              </p>
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="register-first-name"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                  >
                    First name
                  </label>
                  <input
                    id="register-first-name"
                    type="text"
                    placeholder="Alice"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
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
                    htmlFor="register-last-name"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                  >
                    Last name
                  </label>
                  <input
                    id="register-last-name"
                    type="text"
                    placeholder="Traveler"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] px-3.5 py-2.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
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
                  htmlFor="register-email"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="alice@example.com"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] py-2.5 pl-10 pr-3.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
                      errors.email
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                        : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
                    }`}
                    {...register("email")}
                  />
                </div>
                {errors.email?.message && (
                  <p className="text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="register-password"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] py-2.5 pl-10 pr-10 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
                      errors.password
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                        : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
                    }`}
                    {...register("password")}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E808C] hover:text-[#1E2C35]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="register-password-confirm"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="register-password-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    className={`block w-full rounded-xl border bg-[#FAFBFB] py-2.5 pl-10 pr-3.5 text-sm text-[#1E2C35] placeholder:text-[#9AAAB5] transition focus:bg-white focus:outline-none focus:ring-2 ${
                      errors.password_confirm
                        ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                        : "border-[#D5E0E6] focus:border-[#5C7A8C] focus:ring-[#D5E0E6]"
                    }`}
                    {...register("password_confirm")}
                  />
                </div>
                {errors.password_confirm?.message && (
                  <p className="text-xs text-rose-600">
                    {errors.password_confirm.message}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  isLoading={isSubmitting}
                  className="w-full rounded-full"
                >
                  Register Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>

            <div className="border-t border-[#E6EDF1] pt-5 text-center text-xs text-[#5E717D]">
              Already approved?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#334856] underline underline-offset-4 hover:text-[#1E2C35]"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
