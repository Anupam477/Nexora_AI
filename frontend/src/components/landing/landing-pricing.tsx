"use client";

import Link from "next/link";
import { ArrowRight, Check, Layers } from "lucide-react";

import {
  RollingPillButton,
  ScrollLuminanceHeading,
  StudioCard,
  StudioEyebrow,
} from "@/components/landing/studio-primitives";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TIERS = [
  {
    name: "Self-Hosted",
    badge: "Docker Stack",
    price: "$0",
    subtitle: "PostgreSQL + pgvector + Gemini API",
    featured: false,
    features: [
      "Local PostgreSQL 16 + pgvector HNSW index",
      "PDF, DOCX & Excel document ingestion",
      "Passwordless 6-digit Email OTP access",
      "Complete source code & data ownership",
    ],
    ctaLabel: "Open Workspace",
    ctaHref: "/dashboard",
  },
  {
    name: "Team Cloud",
    badge: "Most Popular",
    price: "Starter",
    subtitle: "Managed Storage + Shared Knowledge Base",
    featured: true,
    features: [
      "Managed pgvector database & auto-backups",
      "S3-compatible encrypted document vault",
      "HTTPS delivery & installable PWA access",
      "Shared team rooms & permission scopes",
    ],
    ctaLabel: "Create Account",
    ctaHref: "/signup",
  },
  {
    name: "Enterprise VPC",
    badge: "Production Scale",
    price: "Custom",
    subtitle: "Dedicated Cloud + Redis Queue + Audit",
    featured: false,
    features: [
      "Redis background ingestion workers",
      "Hybrid search & reranking pipeline",
      "Admin RBAC & usage observability",
      "Private VPC & S3 bucket isolation",
    ],
    ctaLabel: "Explore Architecture",
    ctaHref: "#how-it-works",
  },
];

/** Clean Studio Deployment Tiers tailored cleanly to Nexora AI */
export function LandingPricing() {
  return (
    <section
      id="tiers"
      className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <StudioEyebrow icon={Layers} label="Deployment Editions" />
        <ScrollLuminanceHeading className="mt-4">
          Start Locally, Scale Globally
        </ScrollLuminanceHeading>
        <p className="mt-3 font-[family-name:var(--font-ubuntu)] text-base text-[var(--muted-foreground)] dark:text-white/65">
          Deploy on your own infrastructure with Docker or scale smoothly to
          managed cloud and private VPC environments.
        </p>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {TIERS.map((tier) => (
          <StudioCard
            key={tier.name}
            withGrid={tier.featured}
            className={cn(
              "flex flex-col p-6 sm:p-7",
              tier.featured &&
                "border-[#2563eb]/45 dark:border-[#8db9f0]/40 dark:bg-white/[0.045]"
            )}
          >
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-[family-name:var(--font-outfit)] text-lg font-bold text-[var(--foreground)] dark:text-white">
                  {tier.name}
                </h3>
                <Badge
                  variant={tier.featured ? "primary" : "surface"}
                  className="font-[family-name:var(--font-outfit)] text-[10px]"
                >
                  {tier.badge}
                </Badge>
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="font-[family-name:var(--font-bitcount)] text-3xl font-semibold text-[var(--foreground)] dark:text-white">
                  {tier.price}
                </span>
                {tier.price === "$0" ? (
                  <span className="font-[family-name:var(--font-ubuntu)] text-xs font-medium text-[var(--muted-foreground)]">
                    / open stack
                  </span>
                ) : null}
              </div>
              <p className="mt-1 font-[family-name:var(--font-ubuntu)] text-xs text-[var(--muted-foreground)] dark:text-white/60">
                {tier.subtitle}
              </p>

              <ul className="mt-6 flex-1 space-y-2.5 border-t border-[var(--border)]/75 pt-5 dark:border-white/10">
                {tier.features.map((feat) => (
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
                {tier.featured ? (
                  <RollingPillButton
                    href={tier.ctaHref}
                    label={tier.ctaLabel}
                    variant="brand"
                    className="w-full justify-between"
                  />
                ) : tier.ctaHref.startsWith("#") ? (
                  <a
                    href={tier.ctaHref}
                    className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--border)] bg-white/80 px-5 font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white"
                  >
                    {tier.ctaLabel}
                  </a>
                ) : (
                  <Link
                    href={tier.ctaHref}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-white/80 px-5 font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--primary)] dark:border-white/15 dark:bg-white/[0.04] dark:text-white"
                  >
                    <span>{tier.ctaLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </StudioCard>
        ))}
      </div>
    </section>
  );
}
