import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Plane,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/Button";
import { useAuth } from "@/features/auth/context/AuthContext";
import { parseApiError } from "@/utils/apiError";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.first_name}!`);
      if (fromPath) {
        navigate(fromPath, { replace: true });
      } else if (user.role === "ADMIN") {
        navigate("/admin/dashboard", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      const parsed = parseApiError(err, "Unable to log in.");
      if (parsed.code === "ACCOUNT_PENDING") {
        toast.info(parsed.message);
        navigate("/pending-approval", { state: { email: values.email } });
        return;
      }
      if (parsed.code === "ACCOUNT_REJECTED") {
        toast.error(parsed.message);
        navigate("/account-rejected", { state: { email: values.email } });
        return;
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
            src="/images/hero-mist.jpg"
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
              AIRBOOKING RESERVE
            </div>

            <div className="space-y-2.5">
              <h2 className="font-serif-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Quiet precision before every departure.
              </h2>
              <p className="text-xs leading-relaxed text-[#D5E0E6]">
                Sign in with your approved traveler or administrator account to reserve flights, settle holds, and follow live schedules.
              </p>
            </div>
          </div>

          <div className="mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-[#DCE7EE]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <span>
                Short-lived in-memory JWT paired with CSRF-protected HttpOnly refresh rotation.
              </span>
            </div>
            <p className="text-[11px] text-[#B7CCD8]">
              Only administrator-approved accounts can obtain active authentication sessions.
            </p>
          </div>
        </aside>

        {/* Sign In Form Panel */}
        <div className="p-5 sm:p-8 lg:col-span-7 lg:p-10">
          <div className="mx-auto max-w-md space-y-6">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5C7A8C]">
                Member Access
              </span>
              <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-[#1E2C35] sm:text-4xl">
                Sign In
              </h1>
              <p className="text-xs text-[#5E717D]">
                Enter your email and password to continue to AirBooking.
              </p>
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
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
                  htmlFor="login-password"
                  className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#506573]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C9BAE]" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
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

              <div className="pt-2">
                <Button
                  type="submit"
                  size="lg"
                  isLoading={isSubmitting}
                  className="w-full rounded-full"
                >
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>

            <div className="border-t border-[#E6EDF1] pt-5 text-center text-xs text-[#5E717D]">
              Don&apos;t have an account yet?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#334856] underline underline-offset-4 hover:text-[#1E2C35]"
              >
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
