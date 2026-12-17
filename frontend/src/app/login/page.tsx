"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowUpRight, Mail } from "lucide-react";

import { AuthMiniOrb } from "@/components/auth/auth-companion-orb";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpVerificationStep } from "@/components/auth/otp-verification-step";
import { AlertBanner } from "@/components/ui/alert-banner";
import { FormField, Input } from "@/components/ui/input";
import { useOtpAuthFlow } from "@/hooks/use-otp-auth-flow";
import { cn } from "@/lib/utils";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

function LoginWorkspace() {
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [focusedEmail, setFocusedEmail] = useState(false);

  const {
    challenge,
    challengeNonce,
    otp,
    setOtp,
    stage,
    focusedOtpIdx,
    setFocusedOtpIdx,
    requesting,
    error,
    clearError,
    handleRequestOtp,
    handleVerifyOtp,
    handleContinue,
    resetToEmail,
    computeCompanionMood,
  } = useOtpAuthFlow({
    purpose: "login",
    redirectTo: nextPath,
  });

  const isVerifyStage = challenge !== null;
  const isVerifiedDone = stage === "verified";
  const companionMood = computeCompanionMood(focusedEmail);

  const lookX =
    focusedOtpIdx !== null
      ? (focusedOtpIdx / 5) * 1.4 - 0.7
      : focusedEmail
        ? Math.min(1, email.length / 18) * 1.4 - 0.6
        : 0;

  return (
    <AuthShell
      badge={
        isVerifiedDone
          ? "VERIFIED SECURE"
          : isVerifyStage
            ? "EMAIL VERIFICATION"
            : "PASSWORDLESS ACCESS"
      }
      title={
        isVerifiedDone
          ? "Verified successfully"
          : isVerifyStage
            ? "Check your inbox"
            : "Welcome back"
      }
      subtitle={
        isVerifiedDone
          ? "Your email has been verified. Redirecting to workspace..."
          : isVerifyStage
            ? "Enter the 6-digit one-time code to sign in securely without a password."
            : "Enter your work email to receive a 6-digit verification code."
      }
      companionMood={companionMood}
      lookX={lookX}
    >
      {isVerifyStage && challenge ? (
        <OtpVerificationStep
          key={challengeNonce}
          challenge={challenge}
          otp={otp}
          stage={stage}
          onOtpChange={(code) => {
            setOtp(code);
            if (error) clearError();
          }}
          onSubmit={handleVerifyOtp}
          onResend={() => handleRequestOtp({ email, isResend: true })}
          onChangeEmail={resetToEmail}
          onContinue={handleContinue}
          onFocusDigitChange={setFocusedOtpIdx}
          resending={requesting}
          error={error}
          submitLabel="Verify & Sign In"
          submittingLabel="Verifying code..."
        />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRequestOtp({ email, isResend: false });
          }}
          className="space-y-4"
        >
          {error ? <AlertBanner message={error} /> : null}

          <FormField id="login-email" label="Work or personal email">
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onFocus={() => setFocusedEmail(true)}
              onBlur={() => setFocusedEmail(false)}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) clearError();
              }}
              placeholder="anupam@nexora.ai"
              className="h-11 rounded-xl bg-[var(--card)]"
              required
            />
          </FormField>

          <motion.button
            type="submit"
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.985 }}
            disabled={requesting}
            className={cn(
              "group mt-2 flex h-11 w-full items-center justify-between gap-2 rounded-full border px-1.5 pl-5 font-[family-name:var(--font-outfit)] text-sm font-semibold shadow-sm transition-all cursor-pointer",
              "border-slate-900 bg-slate-900 text-white hover:bg-slate-800",
              "dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-[#e9e8f8]",
              "disabled:cursor-not-allowed disabled:opacity-70"
            )}
          >
            {requesting ? (
              <span className="mx-auto flex items-center gap-2">
                <AuthMiniOrb />
                <span>Sending 6-digit code...</span>
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 opacity-80" />
                  <span>Send verification code</span>
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:rotate-12 dark:bg-slate-950 dark:text-white">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </>
            )}
          </motion.button>

          <p className="pt-1 text-center text-sm text-[var(--muted-foreground)]">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[var(--primary-deep)] hover:underline"
            >
              Sign up
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <div className="h-72 w-full max-w-md animate-pulse rounded-3xl bg-[var(--surface)]" />
        </div>
      }
    >
      <LoginWorkspace />
    </Suspense>
  );
}
