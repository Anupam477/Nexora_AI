"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowUpRight, Mail } from "lucide-react";

import { AuthMiniOrb, type CompanionMood } from "@/components/auth/auth-companion-orb";
import { useAuth } from "@/components/auth/auth-provider";
import { AuthShell } from "@/components/auth/auth-shell";
import { OtpVerificationStep } from "@/components/auth/otp-verification-step";
import { AlertBanner } from "@/components/ui/alert-banner";
import { FormField, Input } from "@/components/ui/input";
import { requestEmailOtp } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { OtpRequestResponse } from "@/types/auth";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

function LoginWorkspace() {
  const { verifyOtpSession, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [challenge, setChallenge] = useState<OtpRequestResponse | null>(null);
  const [challengeNonce, setChallengeNonce] = useState(0);
  const [otp, setOtp] = useState("");
  const [focusedEmail, setFocusedEmail] = useState(false);
  const [focusedOtpIdx, setFocusedOtpIdx] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [authLoading, isAuthenticated, nextPath, router]);

  const companionMood: CompanionMood =
    requesting || verifying
      ? "loading"
      : error
        ? "error"
        : focusedEmail || focusedOtpIdx !== null
          ? "typing"
          : "idle";

  const lookX =
    focusedOtpIdx !== null
      ? (focusedOtpIdx / 5) * 1.4 - 0.7
      : focusedEmail
        ? Math.min(1, email.length / 18) * 1.4 - 0.6
        : 0;

  const handleRequestOtp = async (isResend = false) => {
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setRequesting(true);
    try {
      const response = await requestEmailOtp({
        purpose: "login",
        email: trimmedEmail,
      });
      setChallenge(response);
      setChallengeNonce((n) => n + 1);
      if (isResend) {
        setOtp("");
      }
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to send verification code. Ensure backend server is running."
        )
      );
    } finally {
      setRequesting(false);
    }
  };

  const handleVerifyOtp = async (codeOverride?: string) => {
    if (!challenge) return;
    setError(null);

    const code = (codeOverride ?? otp).replace(/\D/g, "");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    setVerifying(true);
    try {
      await verifyOtpSession({
        purpose: "login",
        email: challenge.email,
        otp: code,
      });
      router.replace(nextPath);
    } catch (err) {
      setError(
        getErrorMessage(err, "Invalid or expired verification code.")
      );
    } finally {
      setVerifying(false);
    }
  };

  const isVerifyStage = challenge !== null;

  return (
    <AuthShell
      badge={isVerifyStage ? "EMAIL VERIFICATION" : "PASSWORDLESS ACCESS"}
      title={isVerifyStage ? "Check your inbox" : "Welcome back"}
      subtitle={
        isVerifyStage
          ? "Enter the 6-digit one-time code to sign in securely without a password."
          : "Enter your work email to receive a 6-digit verification code."
      }
      companionMood={companionMood}
      lookX={lookX}
    >
      {isVerifyStage ? (
        <OtpVerificationStep
          key={challengeNonce}
          challenge={challenge}
          otp={otp}
          onOtpChange={(code) => {
            setOtp(code);
            if (error) setError(null);
          }}
          onSubmit={handleVerifyOtp}
          onResend={() => handleRequestOtp(true)}
          onChangeEmail={() => {
            setChallenge(null);
            setOtp("");
            setError(null);
          }}
          onFocusDigitChange={setFocusedOtpIdx}
          submitting={verifying}
          resending={requesting}
          error={error}
          submitLabel="Verify & Sign In"
          submittingLabel="Verifying code..."
        />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRequestOtp(false);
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
                if (error) setError(null);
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

          {/* <p className="rounded-2xl border border-[var(--border)]/70 bg-[var(--surface)]/45 px-3 py-2 text-center font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] dark:border-white/[0.08] dark:bg-white/[0.03]">
            Passwordless sign-in · Single-use 6-digit email OTP
          </p> */}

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
