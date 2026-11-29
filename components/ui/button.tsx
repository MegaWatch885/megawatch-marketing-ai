
import {
  ButtonHTMLAttributes,
  ReactNode,
} from "react";

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  block?: boolean;
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  block = false,
  disabled,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const base =
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold tracking-tight transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-4 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

  const variants = {
    primary:
      "border border-slate-900 bg-slate-900 text-white shadow-sm shadow-slate-900/10 hover:border-slate-800 hover:bg-slate-800 hover:shadow-md focus-visible:ring-slate-900/15",

    secondary:
      "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:ring-slate-400/20",

    danger:
      "border border-red-600 bg-red-600 text-white shadow-sm shadow-red-600/10 hover:border-red-700 hover:bg-red-700 hover:shadow-md focus-visible:ring-red-500/20",

    ghost:
      "border border-transparent bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-950 focus-visible:ring-slate-400/20",
  };

  const sizes = {
    sm: "min-h-9 rounded-lg px-3.5 py-2 text-xs",
    md: "min-h-10 px-4 py-2.5 text-sm",
    lg: "min-h-12 rounded-xl px-5 py-3 text-sm",
  };

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant]} ${sizes[size]} ${block ? "w-full" : ""
        } ${className}`}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
          aria-hidden="true"
        />
      )}

      <span>
        {loading ? "Loading..." : children}
      </span>
    </button>
  );
}
