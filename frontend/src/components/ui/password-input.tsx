"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PasswordInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  hasError?: boolean;
  onVisibilityChange?: (visible: boolean) => void;
};

/** Password field with accessible show/hide visibility toggle. */
export function PasswordInput({
  className,
  onVisibilityChange,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = React.useState(false);

  const toggleVisibility = () => {
    setVisible((prev) => {
      const next = !prev;
      onVisibilityChange?.(next);
      return next;
    });
  };

  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        className={cn("pr-10", className)}
        {...props}
      />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggleVisibility}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] cursor-pointer"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
