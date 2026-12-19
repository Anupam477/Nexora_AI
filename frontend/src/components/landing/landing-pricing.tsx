"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Briefcase, Check, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";

import {
  RollingPillButton,
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const USE_CASES = [
  {
    name: "Students & Research",
    badge: "Study Smarter",
    label: "Research",
    icon: GraduationCap,
    subtitle: "PDF Notes • Research Papers • Syllabi",
    featured: false,
    features: [
      "Ask questions across lecture notes & PDFs",
      "Extract key concepts, dates & quick summaries",
      "Verify answers with exact cited page numbers",
      "Use general LUNA chat alongside your docs",
    ],
    ctaLabel: "Open Workspace",
    ctaHref: "/dashboard",
  },
  {
    name: "Teams & Operations",
    badge: "Most Popular",
    label: "Teams",
    icon: Briefcase,
    subtitle: "SOPs • Reports • Excel Workbooks",
    featured: true,
    features: [
      "Query Q4 sheets, budgets & KPI figures",
      "Hybrid vector + keyword search for exact IDs",
      "Share files with viewer or editor scopes",
      "Track usage, latency & citations in Analytics",
    ],
    ctaLabel: "Create Account",
    ctaHref: "/signup",
  },
  {
    name: "HR & Policy Docs",
    badge: "Private & Scoped",
    label: "Policies",
    icon: ShieldCheck,
    subtitle: "Handbooks • Compliance • Leave Rules",
    featured: false,
    features: [
      "Instant answers from company policy PDFs",
      "Strict document-level access permissions",
      "Passwordless 6-digit Email OTP login",
      "Admin RBAC & workspace activity audit logs",
    ],
    ctaLabel: "Explore Architecture",
    ctaHref: "#how-it-works",
  },
];

const FAN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function getFanInitial(index: number, isDesktop: boolean) {
  if (!isDesktop) {
    return {
      opacity: 0,
      y: 28,
      x: 0,
      rotate: index === 0 ? -2.5 : index === 2 ? 2.5 : 0,
      scale: 0.96,
    };
  }
  if (index === 0) {
    return { opacity: 0, x: "68%", y: 30, rotate: -10, scale: 0.9 };
  }
  if (index === 2) {
    return { opacity: 0, x: "-68%", y: 30, rotate: 10, scale: 0.9 };
  }
  return { opacity: 0, x: 0, y: 20, rotate: 0, scale: 0.94 };
}

/** Clean Studio Use Cases section with a smooth Fan Reveal animation */
export function LandingPricing() {
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <section
      id="tiers"
      className="mx-auto max-w-6xl scroll-mt-24 overflow-x-clip px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <StudioEyebrow icon={Sparkles} label="Use Cases" />
        <ScrollLuminanceHeading className="mt-4">
          Built for Real Workflows
        </ScrollLuminanceHeading>
        <p className="mt-3 font-[family-name:var(--font-ubuntu)] text-base text-[var(--muted-foreground)] dark:text-white/65">
          Turn scattered PDFs, Word policies, and Excel sheets into accurate,
          source-cited answers for students, teams, and HR workspaces.
        </p>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {USE_CASES.map((item, idx) => {
          const Icon = item.icon;
          const initialState = prefersReducedMotion
            ? { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }
            : getFanInitial(idx, isDesktop);
          return (
            <motion.div
              key={item.name}
              initial={initialState}
              whileInView={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.85,
                      delay: idx === 1 ? 0 : 0.14,
                      ease: FAN_EASE,
                    }
              }
              style={{ transformOrigin: "bottom center" }}
              className={cn(
                "flex",
                item.featured ? "relative z-20" : "relative z-10"
              )}
            >
              <StudioCard
                withGrid={item.featured}
                className={cn(
                  "flex w-full flex-col p-6 sm:p-7",
                  item.featured &&
                    "border-[#2563eb]/45 dark:border-[#8db9f0]/40 dark:bg-white/[0.045]"
                )}
              >
              <div className="flex h-full flex-col">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-[family-name:var(--font-outfit)] text-lg font-bold text-[var(--foreground)] dark:text-white">
                    {item.name}
                  </h3>
                  <Badge
                    variant={item.featured ? "primary" : "surface"}
                    className="font-[family-name:var(--font-outfit)] text-[10px]"
                  >
                    {item.badge}
                  </Badge>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                      item.featured
                        ? "border-[#2563eb]/30 bg-[#2563eb]/10 text-[#2563eb] dark:border-[#8db9f0]/30 dark:bg-[#8db9f0]/10 dark:text-[#8db9f0]"
                        : "border-[var(--border)] bg-[var(--muted)]/50 text-[var(--foreground)] dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
                    )}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span className="font-[family-name:var(--font-bitcount)] text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                    {item.label}
                  </span>
                </div>
                <p className="mt-2 font-[family-name:var(--font-ubuntu)] text-xs text-[var(--muted-foreground)] dark:text-white/60">
                  {item.subtitle}
                </p>

                <ul className="mt-6 flex-1 space-y-2.5 border-t border-[var(--border)]/75 pt-5 dark:border-white/10">
                  {item.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 font-[family-name:var(--font-ubuntu)] text-sm text-[var(--foreground)] dark:text-white/85"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb] dark:text-[#8db9f0]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6">
                  {item.featured ? (
                    <RollingPillButton
                      href={item.ctaHref}
                      label={item.ctaLabel}
                      variant="brand"
                      className="w-full justify-between"
                    />
                  ) : item.ctaHref.startsWith("#") ? (
                    <a
                      href={item.ctaHref}
                      className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--border)] bg-white/80 px-5 font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white"
                    >
                      {item.ctaLabel}
                    </a>
                  ) : (
                    <Link
                      href={item.ctaHref}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-white/80 px-5 font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white"
                    >
                      <span>{item.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}
                </div>
              </div>
              </StudioCard>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
