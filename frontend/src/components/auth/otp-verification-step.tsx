"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Clock,
  Lock,
  Mail,
  MessageSquareCode,
  Pencil,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { AuthMiniOrb } from "@/components/auth/auth-companion-orb";
import { AlertBanner } from "@/components/ui/alert-banner";
import { OtpInput } from "@/components/ui/otp-input";
import type { OtpVerificationStage } from "@/hooks/use-otp-auth-flow";
import { cn } from "@/lib/utils";
import type { OtpRequestResponse } from "@/types/auth";

interface OtpVerificationStepProps {
  challenge: OtpRequestResponse;
  otp: string;
  stage?: OtpVerificationStage;
  onOtpChange: (code: string) => void;
  onSubmit: (codeOverride?: string) => Promise<void>;
  onResend: () => Promise<void>;
  onChangeEmail: () => void;
  onContinue?: () => void;
  onFocusDigitChange?: (index: number | null) => void;
  resending: boolean;
  error: string | null;
  submitLabel: string;
  submittingLabel: string;
}

const VERIFIED_PARTICLES = [
  { x: -64, y: -38, delay: 0.04, size: 4 },
  { x: 66, y: -34, delay: 0.08, size: 5 },
  { x: -72, y: 20, delay: 0.12, size: 3.5 },
  { x: 70, y: 26, delay: 0.06, size: 4 },
  { x: -34, y: -66, delay: 0.1, size: 3.5 },
  { x: 38, y: -64, delay: 0.14, size: 4.5 },
  { x: -42, y: 58, delay: 0.1, size: 4 },
  { x: 44, y: 60, delay: 0.05, size: 3.5 },
  { x: 0, y: -74, delay: 0.09, size: 3 },
  { x: 0, y: 72, delay: 0.13, size: 3 },
];

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * 4-Stage Kinetic OTP Verification Experience matching the video choreography:
 * 1. Digit entry with sweeping orbital focus ring + bottom Fill toast bar.
 * 2. Circular orbit spin of all 6 digit cards around center dot while verifying.
 * 3. Smooth emerald orbital lock -> implosion into concentric rounded-square checkmark + sparks.
 * 4. "Verified and secure" badge + emerald Continue CTA.
 */
export function OtpVerificationStep({
  challenge,
  otp,
  stage = "input",
  onOtpChange,
  onSubmit,
  onResend,
  onChangeEmail,
  onContinue,
  onFocusDigitChange,
  resending,
  error,
  submitLabel,
  submittingLabel,
}: OtpVerificationStepProps) {
  const [startedAtMs] = useState(() => Date.now());
  const [nowMs, setNowMs] = useState(startedAtMs);
  const [autoFilling, setAutoFilling] = useState(false);
  const [fillHighlightIdx, setFillHighlightIdx] = useState<number | null>(null);
  const fillTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    return () => {
      for (const id of fillTimersRef.current) clearTimeout(id);
    };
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
  const isOrbitPhase = stage === "orbiting" || stage === "orbit-emerald";
  const isOrbitEmerald = stage === "orbit-emerald";
  const isVerified = stage === "verified";
  const digits = Array.from({ length: 6 }, (_, i) => cleanOtp[i] || "");

  // Sequentially ripple-type dev preview code and auto-trigger orbital verification
  const handleAnimatedFill = () => {
    const preview = (challenge.dev_preview_otp || "").replace(/\D/g, "");
    if (preview.length !== 6 || autoFilling || stage !== "input") return;

    for (const id of fillTimersRef.current) clearTimeout(id);
    fillTimersRef.current = [];
    setAutoFilling(true);

    for (let i = 1; i <= 6; i++) {
      const id = setTimeout(() => {
        const partial = preview.slice(0, i);
        setFillHighlightIdx(Math.min(5, i - 1));
        onOtpChange(partial);
        if (i === 6) {
          setAutoFilling(false);
          const submitId = setTimeout(() => {
            setFillHighlightIdx(null);
            if (!isExpired) {
              void onSubmit(preview);
            }
          }, 180);
          fillTimersRef.current.push(submitId);
        }
      }, i * 55);
      fillTimersRef.current.push(id);
    }
  };

  return (
    <div className="space-y-4">
      {error && stage === "input" ? <AlertBanner message={error} /> : null}

      {/* Target Email Pill (hidden once verified to match clean video success stage) */}
      {!isVerified ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)]/85 bg-[var(--surface)]/55 px-3.5 py-2.5 dark:border-white/[0.1] dark:bg-white/[0.03]">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#8db9f0]/20 text-[#2563eb] dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
              <Mail className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] text-[var(--muted-foreground)]">
                Code sent to
              </p>
              <p className="truncate font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white">
                {challenge.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onChangeEmail}
            disabled={stage !== "input" || resending}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-white/90 px-2.5 py-1 font-[family-name:var(--font-outfit)] text-[11px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] dark:border-white/[0.14] dark:bg-white/[0.06] dark:text-white cursor-pointer disabled:opacity-50"
          >
            <Pencil className="h-3 w-3" />
            Change
          </button>
        </div>
      ) : null}

      {/* Animated Center Choreography Stage */}
      <AnimatePresence mode="wait">
        {stage === "input" ? (
          <motion.form
            key="otp-stage-input"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={(e) => {
              e.preventDefault();
              void onSubmit();
            }}
            className="space-y-4"
          >
            <div className="space-y-2.5">
              <label
                htmlFor="otp-digit-0"
                className="block font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white/90"
              >
                Enter 6-digit verification code
              </label>

              <OtpInput
                value={otp}
                onChange={onOtpChange}
                onComplete={(completedCode) => {
                  if (!autoFilling && !isExpired) {
                    void onSubmit(completedCode);
                  }
                }}
                onFocusIndexChange={onFocusDigitChange}
                activeSlotOverride={fillHighlightIdx}
                disabled={false}
                hasError={Boolean(error)}
              />

              {/* Expiry Timer + Resend Cooldown */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-[family-name:var(--font-bitcount)] text-[10.5px]",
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
                  <span className="font-[family-name:var(--font-bitcount)] text-[10.5px] text-[var(--muted-foreground)]">
                    Resend in {cooldownRemaining}s
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void onResend()}
                    disabled={resending}
                    className="inline-flex items-center gap-1 font-[family-name:var(--font-outfit)] font-semibold text-[#2563eb] transition-colors hover:underline dark:text-[#8db9f0] cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={cn("h-3 w-3", resending ? "animate-spin" : "")}
                    />
                    {resending ? "Sending..." : "Resend code"}
                  </button>
                )}
              </div>
            </div>

            {/* Video-Styled Bottom Autofill Banner (dev_preview mode) */}
            {challenge.delivery_mode === "dev_preview" && challenge.dev_preview_otp ? (
              <div
                data-testid="dev-otp-preview"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white/85 px-3.5 py-2.5 shadow-sm backdrop-blur-md dark:border-white/[0.12] dark:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)]/80 bg-[var(--surface)]/80 text-[#2563eb] dark:border-white/[0.14] dark:bg-white/[0.06] dark:text-[#8db9f0]">
                    <MessageSquareCode className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-[family-name:var(--font-bitcount)] text-[9.5px] font-medium tracking-wider text-[var(--muted-foreground)] uppercase">
                      Email · OTP Preview
                    </p>
                    <p className="truncate font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--foreground)] dark:text-white/90">
                      <span className="font-[family-name:var(--font-bitcount)] font-bold tracking-wider">
                        {challenge.dev_preview_otp}
                      </span>{" "}
                      is your verification code.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="dev-otp-fill-btn"
                  onClick={handleAnimatedFill}
                  disabled={autoFilling}
                  className="shrink-0 rounded-full bg-slate-900 px-4 py-1.5 font-[family-name:var(--font-outfit)] text-xs font-semibold text-white shadow-xs transition-all hover:scale-[1.03] hover:bg-slate-800 active:scale-[0.97] dark:bg-white dark:text-slate-950 dark:hover:bg-[#e9e8f8] cursor-pointer disabled:opacity-60"
                >
                  {autoFilling ? "..." : "Fill"}
                </button>
              </div>
            ) : null}

            <motion.button
              type="submit"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              disabled={!isComplete || isExpired || autoFilling}
              className={cn(
                "group flex h-11 w-full items-center justify-between gap-2 rounded-full border px-1.5 pl-5 font-[family-name:var(--font-outfit)] text-sm font-semibold shadow-sm transition-all cursor-pointer",
                "border-slate-900 bg-slate-900 text-white hover:bg-slate-800",
                "dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#e9e8f8]",
                "disabled:cursor-not-allowed disabled:opacity-60"
              )}
            >
              <span>{submitLabel}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:rotate-12 dark:bg-slate-950 dark:text-white">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </motion.button>
          </motion.form>
        ) : isOrbitPhase ? (
          <motion.div
            key="otp-stage-orbit"
            data-testid="otp-orbit-stage"
            data-orbit-color={isOrbitEmerald ? "emerald" : "verifying"}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.18, transition: { duration: 0.26, ease: "easeIn" } }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="flex flex-col items-center justify-center space-y-5 py-3"
          >
            {/* Circular Orbital Verification Stage */}
            <div className="relative flex h-[212px] w-[212px] items-center justify-center">
              {/* Circular Orbit Ring Track */}
              <motion.div
                animate={{
                  scale: isOrbitEmerald ? 1.03 : 1,
                }}
                transition={{ duration: 0.3 }}
                className={cn(
                  "absolute h-[164px] w-[164px] rounded-full border transition-colors duration-300",
                  isOrbitEmerald
                    ? "border-emerald-500/60 shadow-[0_0_28px_rgba(16,185,129,0.28)] dark:border-emerald-400/55"
                    : "border-slate-300/80 dark:border-white/[0.16]"
                )}
              />

              {/* Center Pulsing Optical Core Dot */}
              <motion.span
                animate={{ scale: isOrbitEmerald ? [1, 1.35, 1] : [1, 1.18, 1] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                className={cn(
                  "relative z-10 h-2 w-2 rounded-full transition-colors duration-300",
                  isOrbitEmerald
                    ? "bg-emerald-500 shadow-[0_0_14px_rgba(16,185,129,0.9)] dark:bg-emerald-400"
                    : "bg-slate-600 shadow-[0_0_10px_rgba(141,185,240,0.65)] dark:bg-white/85"
                )}
              />

              {/* Orbiting Wheel Carrying Upright 6-Digit Tiles */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2.3, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 flex items-center justify-center"
              >
                {digits.map((digit, index) => {
                  const angleRad = ((index * 60 - 90) * Math.PI) / 180;
                  const radius = 82;
                  const x = Math.round(Math.cos(angleRad) * radius * 10) / 10;
                  const y = Math.round(Math.sin(angleRad) * radius * 10) / 10;

                  return (
                    <div
                      key={index}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                      }}
                      className="absolute flex items-center justify-center"
                    >
                      {/* Counter-rotate smoothly so digits always remain upright */}
                      <motion.div
                        animate={{ rotate: -360 }}
                        transition={{ duration: 2.3, repeat: Infinity, ease: "linear" }}
                        className={cn(
                          "flex h-11 w-10 items-center justify-center rounded-xl border-2 font-[family-name:var(--font-outfit)] text-lg font-bold shadow-md backdrop-blur-md transition-colors duration-300",
                          isOrbitEmerald
                            ? "border-emerald-500 bg-emerald-50/95 text-emerald-700 shadow-[0_0_18px_rgba(16,185,129,0.35)] dark:border-emerald-400 dark:bg-[#081a14]/95 dark:text-emerald-300"
                            : "border-slate-300 bg-white/95 text-slate-900 dark:border-white/30 dark:bg-[#111520]/95 dark:text-white"
                        )}
                      >
                        {digit}
                      </motion.div>
                    </div>
                  );
                })}
              </motion.div>
            </div>

            <div className="flex items-center gap-2 font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--muted-foreground)] dark:text-white/65">
              <AuthMiniOrb />
              <span>
                {isOrbitEmerald ? "Code accepted — securing session..." : submittingLabel}
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="otp-stage-verified"
            data-testid="otp-verified-stage"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 280, damping: 22 }}
            className="flex flex-col items-center space-y-5 py-2"
          >
            {/* Concentric Emerald Rounded-Square Ripples + Particle Burst */}
            <div className="relative flex h-[176px] w-full items-center justify-center">
              {/* Bursting Emerald Spark Particles */}
              {VERIFIED_PARTICLES.map((p, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    opacity: [0, 0.95, 0],
                    scale: [0.4, 1.15, 0.2],
                  }}
                  transition={{
                    duration: 1.35,
                    delay: p.delay,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ width: p.size, height: p.size }}
                  className="pointer-events-none absolute rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                />
              ))}

              {/* Outer Pulsing Rounded-Square Halo */}
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: [0.95, 1.06, 1], opacity: [0.25, 0.4, 0.22] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute h-36 w-36 rotate-6 rounded-[30px] border border-emerald-500/25 dark:border-emerald-400/20"
              />
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: [0.96, 1.04, 1], opacity: [0.4, 0.55, 0.35] }}
                transition={{ duration: 1.9, repeat: Infinity, ease: "easeInOut", delay: 0.15 }}
                className="pointer-events-none absolute h-24 w-24 -rotate-3 rounded-[24px] border border-emerald-500/35 dark:border-emerald-400/35"
              />

              {/* Central Emerald Checkmark Square Badge */}
              <motion.div
                initial={{ scale: 0.3, rotate: -12 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
                className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/75 bg-emerald-500/12 shadow-[0_0_36px_rgba(16,185,129,0.38)] dark:border-emerald-400/80 dark:bg-emerald-500/15"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7 text-emerald-600 dark:text-emerald-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <motion.path
                    d="M5 13l4 4L19 7"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.42, delay: 0.12, ease: "easeOut" }}
                  />
                </svg>
              </motion.div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)] dark:text-white/65">
              <Lock className="h-3.5 w-3.5 text-emerald-500" />
              <span>Verified and secure</span>
            </div>

            <motion.button
              type="button"
              data-testid="otp-continue-btn"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onContinue}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-6 font-[family-name:var(--font-outfit)] text-sm font-semibold text-slate-950 shadow-[0_14px_34px_-10px_rgba(16,185,129,0.65)] transition-colors hover:bg-emerald-400 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowUpRight className="h-4 w-4 stroke-[2.2]" />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {stage === "input" ? (
        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-[11px] text-[var(--muted-foreground)]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          <span>Single-use cryptographic code · Rate-limited against brute force</span>
        </p>
      ) : null}
    </div>
  );
}
