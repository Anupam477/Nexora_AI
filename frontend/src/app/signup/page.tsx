"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function SignupPage() {
  const { verifyOtpSession, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [challenge, setChallenge] = useState<OtpRequestResponse | null>(null);
  const [challengeNonce, setChallengeNonce] = useState(0);
  const [otp, setOtp] = useState("");
  const [focusedField, setFocusedField] = useState<"name" | "email" | null>(null);
  const [focusedOtpIdx, setFocusedOtpIdx] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  const companionMood: CompanionMood =
    requesting || verifying
      ? "loading"
      : error
        ? "error"
        : focusedField !== null || focusedOtpIdx !== null
          ? "typing"
          : "idle";

  const activeTextLen =
    focusedField === "name"
      ? fullName.length
      : focusedField === "email"
        ? email.length
        : 0;

  const lookX =
    focusedOtpIdx !== null
      ? (focusedOtpIdx / 5) * 1.4 - 0.7
      : focusedField
        ? Math.min(1, activeTextLen / 18) * 1.4 - 0.6
        : 0;

  const handleRequestOtp = async (isResend = false) => {
    setError(null);
    const cleanedName = fullName.trim();
    const cleanedEmail = email.trim();

    if (cleanedName.length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setRequesting(true);
    try {
      const response = await requestEmailOtp({
        purpose: "signup",
        full_name: cleanedName,
        email: cleanedEmail,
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
          "Signup verification failed. Ensure backend server is running."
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
        purpose: "signup",
        email: challenge.email,
        otp: code,
      });
      router.replace("/dashboard");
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
      badge={isVerifyStage ? "VERIFY EMAIL" : "CREATE ACCOUNT"}
      title={isVerifyStage ? "Verify your email" : "Join Nexora AI"}
      subtitle={
        isVerifyStage
          ? "Enter the 6-digit confirmation code to activate your Nexora AI account."
          : "Create your passwordless workspace account verified via email OTP."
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
          submitLabel="Verify & Create Account"
          submittingLabel="Creating account..."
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

          <FormField id="signup-name" label="Full name">
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onFocus={() => setFocusedField("name")}
              onBlur={() => setFocusedField(null)}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Anupam Kumar"
              className="h-11 rounded-xl bg-[var(--card)]"
              required
            />
          </FormField>

          <FormField id="signup-email" label="Email address">
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField(null)}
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
                <span>Sending verification code...</span>
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 opacity-80" />
                  <span>Send 6-digit OTP</span>
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-transform duration-300 group-hover:rotate-12 dark:bg-slate-950 dark:text-white">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </>
            )}
          </motion.button>

          <p className="rounded-2xl border border-[var(--border)]/70 bg-[var(--surface)]/45 px-3 py-2 text-center font-[family-name:var(--font-bitcount)] text-[10px] text-[var(--muted-foreground)] dark:border-white/[0.08] dark:bg-white/[0.03]">
            First verified account → admin · subsequent → member
          </p>

          <p className="pt-1 text-center text-sm text-[var(--muted-foreground)]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[var(--primary-deep)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
