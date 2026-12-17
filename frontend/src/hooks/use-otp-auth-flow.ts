"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type { CompanionMood } from "@/components/auth/auth-companion-orb";
import { useAuth } from "@/components/auth/auth-provider";
import { requestEmailOtp } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import type { OtpPurpose, OtpRequestResponse } from "@/types/auth";

export type OtpVerificationStage =
  | "input"
  | "orbiting"
  | "orbit-emerald"
  | "verified";

interface UseOtpAuthFlowOptions {
  purpose: OtpPurpose;
  redirectTo: string;
}

const waitMs = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Shared passwordless Email OTP choreography hook reused across Login and Sign Up:
 * handles OTP requests, minimum orbital verification spin, emerald celebration
 * before workspace navigation, error shake recovery, and timer cleanup.
 */
export function useOtpAuthFlow({ purpose, redirectTo }: UseOtpAuthFlowOptions) {
  const {
    verifyOtpSession,
    isAuthenticated,
    isLoading: authLoading,
  } = useAuth();
  const router = useRouter();

  const [challenge, setChallenge] = useState<OtpRequestResponse | null>(null);
  const [challengeNonce, setChallengeNonce] = useState(0);
  const [otp, setOtp] = useState("");
  const [stage, setStage] = useState<OtpVerificationStage>("input");
  const [focusedOtpIdx, setFocusedOtpIdx] = useState<number | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const holdRedirectRef = useRef(false);
  const mountedRef = useRef(true);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  // Already-authenticated visitors entering /login or /signup redirect cleanly,
  // unless they are actively watching the OTP Verified celebration beat.
  useEffect(() => {
    if (!authLoading && isAuthenticated && !holdRedirectRef.current) {
      router.replace(redirectTo);
    }
  }, [authLoading, isAuthenticated, redirectTo, router]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const handleContinue = useCallback(() => {
    clearScheduledTimers();
    router.replace(redirectTo);
  }, [clearScheduledTimers, redirectTo, router]);

  const handleRequestOtp = useCallback(
    async ({
      email,
      fullName,
      isResend = false,
    }: {
      email: string;
      fullName?: string;
      isResend?: boolean;
    }) => {
      setError(null);
      const trimmedEmail = email.trim();
      const trimmedName = (fullName ?? "").trim();

      if (purpose === "signup" && !isResend && trimmedName.length < 2) {
        setError("Full name must be at least 2 characters.");
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }

      setRequesting(true);
      try {
        const response = await requestEmailOtp({
          purpose,
          email: trimmedEmail,
          ...(purpose === "signup" && trimmedName
            ? { full_name: trimmedName }
            : {}),
        });
        if (!mountedRef.current) return;
        setChallenge(response);
        setChallengeNonce((n) => n + 1);
        setStage("input");
        if (isResend) {
          setOtp("");
        }
      } catch (err) {
        if (!mountedRef.current) return;
        setError(
          getErrorMessage(
            err,
            purpose === "signup"
              ? "Signup verification failed. Ensure backend server is running."
              : "Unable to send verification code. Ensure backend server is running."
          )
        );
      } finally {
        if (mountedRef.current) {
          setRequesting(false);
        }
      }
    },
    [purpose]
  );

  const handleVerifyOtp = useCallback(
    async (codeOverride?: string) => {
      if (!challenge || stage !== "input") return;
      setError(null);

      const code = (codeOverride ?? otp).replace(/\D/g, "");
      if (code.length !== 6) {
        setError("Please enter the complete 6-digit verification code.");
        return;
      }

      clearScheduledTimers();
      holdRedirectRef.current = true;
      setStage("orbiting");

      const startedAt = Date.now();
      try {
        const [user] = await Promise.all([
          verifyOtpSession({
            purpose,
            email: challenge.email,
            otp: code,
          }),
          waitMs(920),
        ]);
        void user;
        if (!mountedRef.current) return;

        setStage("orbit-emerald");
        scheduleTimeout(() => {
          if (!mountedRef.current) return;
          setStage("verified");
          scheduleTimeout(() => {
            if (mountedRef.current) {
              router.replace(redirectTo);
            }
          }, 1750);
        }, 460);
      } catch (err) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < 420) {
          await waitMs(420 - elapsed);
        }
        if (!mountedRef.current) return;
        holdRedirectRef.current = false;
        setStage("input");
        setError(getErrorMessage(err, "Invalid or expired verification code."));
      }
    },
    [
      challenge,
      clearScheduledTimers,
      otp,
      purpose,
      redirectTo,
      router,
      scheduleTimeout,
      stage,
      verifyOtpSession,
    ]
  );

  const resetToEmail = useCallback(() => {
    clearScheduledTimers();
    holdRedirectRef.current = false;
    setChallenge(null);
    setOtp("");
    setStage("input");
    setError(null);
  }, [clearScheduledTimers]);

  const computeCompanionMood = useCallback(
    (isTypingEmail: boolean): CompanionMood => {
      if (stage === "orbit-emerald" || stage === "verified") return "verified";
      if (requesting || stage === "orbiting") return "loading";
      if (error) return "error";
      if (isTypingEmail || focusedOtpIdx !== null) return "typing";
      return "idle";
    },
    [error, focusedOtpIdx, requesting, stage]
  );

  return {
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
  };
}
