import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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
      "Google Gemini API free-tier compatible",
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

/** Honest deployment & usage tiers tailored for Nexora AI */
export function LandingPricing() {
  return (
    <section
      id="tiers"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-2xl text-center">
        <p className="font-mono text-xs font-semibold tracking-[0.18em] text-[var(--primary-deep)] uppercase">
          Deployment Options
        </p>
        <h2 className="mt-3 font-[family-name:var(--font-jakarta)] text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">
          Start Free Locally, Scale When Needed
        </h2>
        <p className="mt-3 text-base text-[var(--muted-foreground)]">
          Deploy locally with full source ownership or scale cleanly to managed
          cloud and private VPC infrastructure.
        </p>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={cn(
              "flex flex-col rounded-3xl border p-6 transition-all",
              tier.featured
                ? "border-[var(--primary)] bg-[var(--surface)]/75 shadow-md"
                : "border-[var(--border)] bg-[var(--card)] shadow-xs"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-[var(--foreground)]">
                {tier.name}
              </h3>
              <Badge variant={tier.featured ? "primary" : "surface"} className="text-[10px]">
                {tier.badge}
              </Badge>
            </div>

            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-[family-name:var(--font-jakarta)] text-3xl font-extrabold text-[var(--foreground)]">
                {tier.price}
              </span>
              {tier.price === "$0" ? (
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  / open stack
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              {tier.subtitle}
            </p>

            <ul className="mt-6 flex-1 space-y-2.5 border-t border-[var(--border)] pt-5">
              {tier.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 text-sm text-[var(--foreground)]"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-deep)]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6">
              {tier.ctaHref.startsWith("#") ? (
                <a
                  href={tier.ctaHref}
                  className={cn(
                    buttonVariants({
                      variant: tier.featured ? "primary" : "outline",
                      size: "md",
                    }),
                    "w-full rounded-full"
                  )}
                >
                  {tier.ctaLabel}
                </a>
              ) : (
                <Link
                  href={tier.ctaHref}
                  className={cn(
                    buttonVariants({
                      variant: tier.featured ? "primary" : "outline",
                      size: "md",
                    }),
                    "w-full rounded-full"
                  )}
                >
                  {tier.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
