import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";

import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SECURITY_HIGHLIGHTS = [
  "Argon2id password hashing with per-user salt",
  "HttpOnly SameSite JWT sessions (XSS protected)",
  "Strict document-level permission scoping",
  "Role-based access control (Admin / Member)",
];

/**
 * Shared responsive 2-column layout for Login and Signup pages.
 */
export function AuthShell({ badge, title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      {/* Ambient Brand Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-24 h-96 w-96 rounded-full bg-[#8db9f0]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-24 -bottom-24 h-96 w-96 rounded-full bg-[#f5b69e]/20 blur-3xl"
      />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <NexoraLogo href="/" />
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Split Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] shadow-xl lg:grid-cols-12">
          {/* Left Info Panel */}
          <aside className="hidden flex-col justify-between border-r border-[var(--border)] bg-[var(--surface)]/70 p-8 lg:col-span-5 lg:flex">
            <div className="space-y-5">
              <Badge variant="primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Enterprise Security
              </Badge>

              <div className="space-y-2.5">
                <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-[var(--foreground)]">
                  Your Private Document Intelligence Hub
                </h2>
                <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
                  Sign in to upload PDF, DOCX, and Excel reports, manage sharing
                  permissions, and ask cited AI questions.
                </p>
              </div>

              <ul className="space-y-3 pt-2">
                {SECURITY_HIGHLIGHTS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-[var(--foreground)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-deep)]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)]/85 p-4 text-xs text-[var(--muted-foreground)]">
              <span className="font-semibold text-[var(--foreground)]">Note:</span>{" "}
              Sabse pehla registered account automatically{" "}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">
                admin
              </code>{" "}
              role paata hai; baaki accounts default{" "}
              <code className="rounded bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[11px]">
                member
              </code>{" "}
              rehte hain.
            </div>
          </aside>

          {/* Right Form Container */}
          <section className="p-6 sm:p-10 lg:col-span-7">
            <div className="mx-auto max-w-md space-y-6">
              <div className="space-y-2">
                <Badge variant="warm" className="font-mono text-[10px]">
                  {badge}
                </Badge>
                <h1 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
                  {title}
                </h1>
                <p className="text-sm text-[var(--muted-foreground)]">{subtitle}</p>
              </div>

              {children}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
