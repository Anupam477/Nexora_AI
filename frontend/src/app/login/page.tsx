"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

import { AuthMiniOrb, type CompanionMood } from "@/components/auth/auth-companion-orb";
import { useAuth } from "@/components/auth/auth-provider";
import { AuthShell } from "@/components/auth/auth-shell";
import { AlertBanner } from "@/components/ui/alert-banner";
import { FormField, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

function getSafeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/dashboard";
  }
  return rawNext;
}

function LoginWorkspace() {
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(
    null
  );
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [authLoading, isAuthenticated, nextPath, router]);

  const companionMood: CompanionMood = submitting
    ? "loading"
    : error
      ? "error"
      : focusedField === "password"
        ? passwordVisible
          ? "peek"
          : "secret"
        : focusedField === "email"
          ? "typing"
          : "idle";

  const lookX =
    focusedField === "email"
      ? Math.min(1, email.length / 18) * 1.4 - 0.6
      : 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      router.replace(nextPath);
    } catch (err) {
      setError(
        getErrorMessage(err, "Login failed. Ensure backend server is running.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="SECURE ACCESS"
      title="Welcome back"
      subtitle="Sign in to access your documents, vector search, and AI Chat."
      companionMood={companionMood}
      lookX={lookX}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? <AlertBanner message={error} /> : null}

        <FormField id="login-email" label="Your email">
          <Input
            id="login-email"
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

        <FormField id="login-password" label="Password">
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            value={password}
            onFocus={() => setFocusedField("password")}
            onBlur={() => setFocusedField(null)}
            onVisibilityChange={setPasswordVisible}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="••••••••••"
            className="h-11 rounded-xl bg-[var(--card)]"
            required
          />
        </FormField>

        <motion.button
          type="submit"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.985 }}
          disabled={submitting}
          className={cn(
            "mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold shadow-sm transition-all cursor-pointer",
            "bg-slate-900 text-white hover:bg-slate-800 dark:bg-[var(--primary)] dark:text-[var(--primary-foreground)] dark:hover:bg-[var(--primary-hover)]",
            "disabled:cursor-not-allowed disabled:opacity-70"
          )}
        >
          {submitting ? (
            <>
              <AuthMiniOrb />
              <span>Logging in...</span>
            </>
          ) : (
            <>
              <span>Log in</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>

        <p className="pt-2 text-center text-sm text-[var(--muted-foreground)]">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-[var(--primary-deep)] hover:underline"
          >
            Sign up
          </Link>
        </p>
      </form>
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
