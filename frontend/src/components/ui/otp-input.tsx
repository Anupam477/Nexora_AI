"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  onFocusIndexChange?: (index: number | null) => void;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
}

/**
 * Accessible 6-digit segmented OTP input supporting positional slot editing,
 * clipboard paste, arrow navigation, and OS autocomplete="one-time-code".
 */
export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  onFocusIndexChange,
  disabled = false,
  hasError = false,
  autoFocus = true,
}: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => {
    const ch = value[idx];
    return ch && /^\d$/.test(ch) ? ch : "";
  });

  useEffect(() => {
    if (!autoFocus || disabled) return;
    const timer = setTimeout(() => {
      refs.current[0]?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [autoFocus, disabled]);

  const serialize = (slots: string[]): string =>
    slots.map((d) => (d && /^\d$/.test(d) ? d : " ")).join("").trimEnd();

  const updateAt = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      onChange(serialize(next));
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (
        let offset = 0;
        offset < cleaned.length && index + offset < length;
        offset++
      ) {
        next[index + offset] = cleaned[offset];
      }
      const nextVal = serialize(next);
      onChange(nextVal);
      const nextFocus = Math.min(length - 1, index + cleaned.length);
      refs.current[nextFocus]?.focus();
      if (next.every((d) => /^\d$/.test(d))) {
        onComplete?.(next.join(""));
      }
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(serialize(next));

    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    }
    if (next.every((d) => /^\d$/.test(d))) {
      onComplete?.(next.join(""));
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        onChange(serialize(next));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        onChange(serialize(next));
        refs.current[index - 1]?.focus();
      }
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
      event.preventDefault();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      refs.current[index + 1]?.focus();
      event.preventDefault();
    }
  };

  const handlePaste = (
    index: number,
    event: React.ClipboardEvent<HTMLInputElement>
  ) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text");
    updateAt(index, pasted);
  };

  return (
    <div
      role="group"
      aria-label="6-digit verification code"
      className="flex w-full items-center justify-between gap-1.5 sm:gap-2.5"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          id={`otp-digit-${index}`}
          data-testid={`otp-digit-${index}`}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${index + 1} of ${length}`}
          disabled={disabled}
          value={digit}
          onFocus={(e) => {
            e.target.select();
            onFocusIndexChange?.(index);
          }}
          onBlur={() => onFocusIndexChange?.(null)}
          onChange={(e) => updateAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={(e) => handlePaste(index, e)}
          className={cn(
            "h-12 w-full min-w-0 max-w-[54px] flex-1 rounded-2xl border bg-white/90 px-0 text-center font-[family-name:var(--font-bitcount)] text-xl font-bold text-[var(--foreground)] shadow-2xs transition-all outline-none sm:h-13",
            "dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white",
            "focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--primary)]/25",
            hasError
              ? "border-rose-400/80 ring-2 ring-rose-400/20 dark:border-rose-500/70"
              : digit
                ? "border-[var(--primary)]/70 bg-[var(--surface)]/35"
                : "border-[var(--border)]",
            "disabled:cursor-not-allowed disabled:opacity-60"
          )}
        />
      ))}
    </div>
  );
}
