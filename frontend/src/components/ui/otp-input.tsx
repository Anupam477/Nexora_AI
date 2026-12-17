"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  onFocusIndexChange?: (index: number | null) => void;
  activeSlotOverride?: number | null;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
}

/**
 * Animated 6-digit segmented OTP input matching the reference kinetic entry:
 * gliding sweeping focus border across slots, centered blinking caret,
 * spring digit pop-in, paste/arrow/backspace support, and tactile shake on error.
 */
export function OtpInput({
  length = 6,
  value,
  onChange,
  onComplete,
  onFocusIndexChange,
  activeSlotOverride = null,
  disabled = false,
  hasError = false,
  autoFocus = true,
}: OtpInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(
    autoFocus && !disabled ? 0 : null
  );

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
    <motion.div
      role="group"
      aria-label="6-digit verification code"
      animate={hasError ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
      transition={{ duration: 0.36, ease: "easeInOut" }}
      className="flex w-full items-center justify-between gap-1.5 sm:gap-2.5"
    >
      {digits.map((digit, index) => {
        const isFocused =
          !disabled &&
          (activeSlotOverride !== null
            ? activeSlotOverride === index
            : focusedIndex === index);

        return (
          <motion.div
            key={index}
            animate={{ scale: digit ? [1, 1.07, 1] : 1 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative h-12 min-w-0 max-w-[52px] flex-1 sm:h-14"
          >
            {/* Gliding Luminous Orbital Border Highlight around Active Slot */}
            {isFocused && !hasError ? (
              <motion.div
                layoutId="nexora-otp-active-ring"
                transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.7 }}
                className="pointer-events-none absolute -inset-[1.5px] overflow-hidden rounded-[17px]"
                aria-hidden="true"
              >
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-[-65%] bg-[conic-gradient(from_0deg,transparent_0deg,transparent_215deg,rgba(37,99,235,0.9)_285deg,rgba(141,185,240,1)_345deg,transparent_360deg)] dark:bg-[conic-gradient(from_0deg,transparent_0deg,transparent_215deg,rgba(141,185,240,0.85)_285deg,rgba(255,255,255,0.95)_345deg,transparent_360deg)]"
                />
                <span className="absolute inset-[1.5px] rounded-[15.5px] bg-white dark:bg-[#111520]" />
              </motion.div>
            ) : null}

            {/* Center Blinking Vertical Caret when slot is focused & empty */}
            {isFocused && !digit ? (
              <motion.span
                aria-hidden="true"
                animate={{ opacity: [1, 0.15, 1] }}
                transition={{ duration: 0.95, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute top-1/2 left-1/2 z-20 h-5 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900 dark:bg-white"
              />
            ) : null}

            <input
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
                setFocusedIndex(index);
                onFocusIndexChange?.(index);
              }}
              onBlur={() => {
                setFocusedIndex((prev) => (prev === index ? null : prev));
                onFocusIndexChange?.(null);
              }}
              onChange={(e) => updateAt(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={(e) => handlePaste(index, e)}
              className={cn(
                "relative z-10 h-full w-full rounded-2xl border px-0 text-center font-[family-name:var(--font-outfit)] text-[21px] font-bold caret-transparent shadow-2xs transition-colors outline-none sm:text-[23px]",
                isFocused && !hasError
                  ? "border-transparent bg-transparent text-[var(--foreground)] dark:text-white"
                  : digit
                    ? "border-slate-300/90 bg-white/95 text-[var(--foreground)] dark:border-white/[0.2] dark:bg-white/[0.06] dark:text-white"
                    : "border-[var(--border)] bg-white/85 text-[var(--foreground)] dark:border-white/[0.1] dark:bg-white/[0.03] dark:text-white",
                hasError
                  ? "border-rose-400/85 bg-rose-50/40 ring-2 ring-rose-400/25 dark:border-rose-500/75 dark:bg-rose-950/20"
                  : "hover:border-[var(--primary)]/50 dark:hover:border-white/25",
                disabled ? "cursor-not-allowed opacity-60" : ""
              )}
            />
          </motion.div>
        );
      })}
    </motion.div>
  );
}
