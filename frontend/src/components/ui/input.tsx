import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", hasError = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={hasError || undefined}
        className={cn(
          "flex h-10 w-full rounded-xl border bg-white/90 px-3.5 py-2 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--foreground)] shadow-2xs backdrop-blur-sm transition-all",
          "dark:bg-white/[0.035] dark:text-white",
          "placeholder:text-[var(--muted-foreground)]/80",
          "focus-visible:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/35",
          "disabled:cursor-not-allowed disabled:opacity-55",
          hasError
            ? "border-[var(--danger-fg)] focus-visible:ring-[var(--danger-fg)]/30"
            : "border-[var(--border)] dark:border-white/[0.11]",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

/** Accessible label + input + error message wrapper */
export function FormField({ id, label, hint, error, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block font-[family-name:var(--font-outfit)] text-xs font-semibold tracking-wide text-[var(--foreground)] dark:text-white/90"
      >
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--danger-fg)]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--muted-foreground)]">{hint}</p>
      ) : null}
    </div>
  );
}
