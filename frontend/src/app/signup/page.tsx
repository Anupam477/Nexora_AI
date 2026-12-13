"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function SignupPage() {
  const { register, isAuthenticated, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState<
    "name" | "email" | "password" | null
  >(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  const companionMood: CompanionMood = submitting
    ? "loading"
    : error
      ? "error"
      : focusedField === "password"
        ? passwordVisible
          ? "peek"
          : "secret"
        : focusedField === "name" || focusedField === "email"
          ? "typing"
          : "idle";

  const activeTextLen =
    focusedField === "name"
      ? fullName.length
      : focusedField === "email"
        ? email.length
        : 0;
  const lookX = focusedField && focusedField !== "password"
    ? Math.min(1, activeTextLen / 18) * 1.4 - 0.6
    : 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError(
        "Password must be at least 8 characters and include 1 letter and 1 number."
      );
      return;
    }

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
      router.replace("/dashboard");
    } catch (err) {
      setError(
        getErrorMessage(err, "Signup failed. Ensure backend server is running.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="CREATE ACCOUNT"
      title="Join Nexora AI"
      subtitle="Create your personal or team Enterprise RAG workspace account."
      companionMood={companionMood}
      lookX={lookX}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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

        <FormField id="signup-email" label="Work email">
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

        <FormField
          id="signup-password"
          label="Password"
          hint="Minimum 8 characters, at least 1 letter and 1 number."
        >
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            value={password}
            onFocus={() => setFocusedField("password")}
            onBlur={() => setFocusedField(null)}
            onVisibilityChange={setPasswordVisible}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Create a strong password"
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
              <span>Creating account...</span>
            </>
          ) : (
            <>
              <span>Create account</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>

        <p className="rounded-xl border border-[var(--border)]/70 bg-[var(--surface)]/45 px-3 py-2 text-center text-[11px] text-[var(--muted-foreground)]">
          First registered account becomes <code className="font-mono font-semibold">admin</code>;
          subsequent accounts receive <code className="font-mono font-semibold">member</code>.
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
    </AuthShell>
  );
}
