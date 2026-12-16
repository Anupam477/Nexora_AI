"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Clock,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { AuthMiniOrb } from "@/components/auth/auth-companion-orb";
import { AlertBanner } from "@/components/ui/alert-banner";
import { OtpInput } from "@/components/ui/otp-input";
import { cn } from "@/lib/utils";
import type { OtpRequestResponse } from "@/types/auth";

interface OtpVerificationStepProps {
  challenge: OtpRequestResponse;
  otp: string;
  onOtpChange: (code: string) => void;
  onSubmit: (codeOverride?: string) => Promise<void>;
  onResend: () => Promise<void>;
  onChangeEmail: () => void;
  onFocusDigitChange?: (index: number | null) => void;
  submitting: boolean;
  resending: boolean;
  error: string | null;
  submitLabel: string;
  submittingLabel: string;
}

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Shared Step-2 Email OTP Verification Panel used across both Sign Up and Login:
 * displays target email chip, 6-digit OTP boxes, expiry clock, resend cooldown, and dev preview helper.
 */
export function OtpVerificationStep({
  challenge,
  otp,
  onOtpChange,
  onSubmit,
  onResend,
  onChangeEmail,
  onFocusDigitChange,
  submitting,
  resending,
  error,
  submitLabel,
  submittingLabel,
}: OtpVerificationStepProps) {
  const [startedAtMs] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(startedAtMs);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(intervalId);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  const expiresRemaining = Math.max(
    0,
    challenge.expires_in_seconds - elapsedSeconds
  );
  const cooldownRemaining = Math.max(
    0,
    challenge.resend_cooldown_seconds - elapsedSeconds
  );

  const cleanOtp = otp.replace(/\D/g, "");
  const isComplete = cleanOtp.length === 6;
  const isExpired = expiresRemaining <= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="space-y-4"
    >
      {error ? <AlertBanner message={error} /> : null}

      {/* Target Email Destination Pill */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/55 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/20 text-[var(--primary-deep)]">
            <Mail className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--muted-foreground)]">
              Code sent to
            </p>
            <p className="truncate text-xs font-semibold text-[var(--foreground)]">
              {challenge.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={submitting || resending}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] cursor-pointer disabled:opacity-60"
        >
          <Pencil className="h-3 w-3" />
          Change
        </button>
      </div>

      {/* 6-Digit Segmented Code Entry */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
        className="space-y-4"
      >
        <div className="space-y-2">
          <label
            htmlFor="otp-digit-0"
            className="block text-xs font-semibold text-[var(--foreground)]"
          >
            Enter 6-digit verification code
          </label>

          <OtpInput
            value={otp}
            onChange={onOtpChange}
            onComplete={(completedCode) => {
              if (!submitting && !isExpired) {
                void onSubmit(completedCode);
              }
            }}
            onFocusIndexChange={onFocusDigitChange}
            disabled={submitting}
            hasError={Boolean(error)}
          />

          {/* Expiration Countdown + Resend Cooldown Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-mono text-[11px]",
                isExpired
                  ? "font-semibold text-rose-500"
                  : expiresRemaining <= 60
                    ? "font-semibold text-amber-600 dark:text-amber-400"
                    : "text-[var(--muted-foreground)]"
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              {isExpired
                ? "Code expired — resend below"
                : `Expires in ${formatTimer(expiresRemaining)}`}
            </span>

            {cooldownRemaining > 0 ? (
              <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                Resend in {cooldownRemaining}s
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void onResend()}
                disabled={resending || submitting}
                className="inline-flex items-center gap-1 font-semibold text-[var(--primary-deep)] transition-colors hover:underline cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={cn("h-3 w-3", resending ? "animate-spin" : "")}
                />
                {resending ? "Sending..." : "Resend code"}
              </button>
            )}
          </div>
        </div>

        {/* Local Dev Preview Banner (only populated when backend runs without SMTP in development) */}
        {challenge.delivery_mode === "dev_preview" && challenge.dev_preview_otp ? (
          <div
            data-testid="dev-otp-preview"
            className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-[var(--primary)]/50 bg-[var(--primary)]/10 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold text-[var(--primary-deep)] uppercase">
                Local Dev Email Preview
              </p>
              <p className="font-mono text-sm font-bold tracking-widest text-[var(--foreground)]">
                {challenge.dev_preview_otp}
              </p>
            </div>
            <button
              type="button"
              data-testid="dev-otp-fill-btn"
              onClick={() => {
                const code = challenge.dev_preview_otp || "";
                onOtpChange(code);
              }}
              disabled={submitting}
              className="shrink-0 rounded-xl border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--foreground)] shadow-2xs transition-colors hover:border-[var(--primary)] cursor-pointer"
            >
              Auto-fill
            </button>
          </div>
        ) : null}

        <motion.button
          type="submit"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.985 }}
          disabled={submitting || !isComplete || isExpired}
          className={cn(
            "group flex h-11 w-full items-center justify-between gap-2 rounded-full border px-1.5 pl-5 font-[family-name:var(--font-outfit)] text-sm font-semibold shadow-sm transition-all cursor-pointer",
            "border-slate-900 bg-slate-900 text-white hover:bg-slate-800",
            "dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#e9e8f8]",
            "disabled:cursor-not-allowed disabled:opacity-65"
          )}
        >
          {submitting ? (
            <span className="mx-auto flex items-center gap-2">
              <AuthMiniOrb />
              <span>{submittingLabel}</span>
            </span>
          ) : (
            <>
              <span>{submitLabel}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:rotate-12 dark:bg-slate-950 dark:text-white">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </>
          )}
        </motion.button>
      </form>

      <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-[11px] text-[var(--muted-foreground)]">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
        <span>Single-use cryptographic code · Rate-limited against brute force</span>
      </p>
    </motion.div>
  );
}
