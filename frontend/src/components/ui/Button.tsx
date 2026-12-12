import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#334856] text-white hover:bg-[#273843] focus-visible:ring-[#7C9BAE] disabled:bg-[#8EAAB9]",
  secondary:
    "border border-[#C9D6DE] bg-white text-[#1E2C35] hover:bg-[#EEF2F4] focus-visible:ring-[#7C9BAE] disabled:bg-[#F6F8F9]",
  danger:
    "bg-rose-700 text-white hover:bg-rose-800 focus-visible:ring-rose-500 disabled:bg-rose-400",
  ghost:
    "text-[#5E717D] hover:bg-[#EEF2F4] hover:text-[#1E2C35] focus-visible:ring-[#7C9BAE]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-5 py-2.5 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

