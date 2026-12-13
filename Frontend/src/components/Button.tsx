import type { ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../utils/cn";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-secondary/25 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none active:translate-y-0 active:scale-[0.99]",
        size === "sm" ? "min-h-9 px-3 text-sm" : "min-h-11 px-4 py-2.5 text-sm",
        variant === "primary" &&
          "bg-secondary text-white hover:bg-[#34464A]",
        variant === "secondary" &&
          "border border-line bg-surface text-ink hover:border-secondary/35 hover:bg-soft",
        variant === "ghost" && "text-ink hover:-translate-y-px hover:bg-secondary/5 hover:text-secondary",
        variant === "danger" &&
          "bg-danger text-white hover:bg-[#A83D32]",
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}
