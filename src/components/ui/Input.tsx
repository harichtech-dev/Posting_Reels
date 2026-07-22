import { InputHTMLAttributes, TextareaHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="block text-sm font-medium"
            style={{ color: "#7F7F7F" }}
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          className={cn(
            "w-full rounded-lg border px-3.5 py-2.5 text-sm transition-all duration-200",
            "focus:outline-none focus:border-[#7F7F7F] focus:ring-1 focus:ring-[#7F7F7F]/30",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            error && "focus:border-[#7F7F7F]",
            className
          )}
          style={{
            backgroundColor: "#F5F5F5",
            borderColor: "#E0E0E0",
            color: "#1A1A1A",
          }}
          {...props}
        />
        {error && <p className="text-xs" style={{ color: "#7F7F7F" }}>{error}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label
            htmlFor={id}
            className="block text-sm font-medium"
            style={{ color: "#7F7F7F" }}
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={id}
          className={cn(
            "w-full rounded-lg border px-3.5 py-2.5 text-sm transition-all duration-200 resize-none",
            "focus:outline-none focus:border-[#7F7F7F] focus:ring-1 focus:ring-[#7F7F7F]/30",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            error && "focus:border-[#7F7F7F]",
            className
          )}
          style={{
            backgroundColor: "#F5F5F5",
            borderColor: "#E0E0E0",
            color: "#1A1A1A",
          }}
          {...props}
        />
        {error && <p className="text-xs" style={{ color: "#7F7F7F" }}>{error}</p>}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
