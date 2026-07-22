import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  loading?: boolean;
  size?: "sm" | "md" | "lg";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      loading,
      size = "md",
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const sizes = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-4 py-2 text-sm",
      lg: "px-6 py-3 text-base",
    };

    const variantClasses = {
      primary: "text-white hover:opacity-90 active:opacity-80",
      secondary: "border hover:opacity-80",
      ghost: "hover:opacity-80",
    };

    const variantStyles: Record<string, React.CSSProperties> = {
      primary: { backgroundColor: "#7F7F7F", color: "#FFFFFF" },
      secondary: { backgroundColor: "#F5F5F5", color: "#1A1A1A", borderColor: "#E0E0E0" },
      ghost: { color: "#7F7F7F" },
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200",
          "focus:outline-none focus:ring-2 focus:ring-[#7F7F7F]/50 focus:ring-offset-2",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          sizes[size],
          variantClasses[variant],
          loading && "cursor-wait",
          className
        )}
        style={variantStyles[variant]}
        {...props}
      >
        {loading && (
          <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
