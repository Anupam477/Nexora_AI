import type { Metadata } from "next";

import { LandingChallenge } from "@/components/landing/landing-challenge";
import { LandingFeatures } from "@/components/landing/landing-features";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { LandingPricing } from "@/components/landing/landing-pricing";
import { LandingWorkflow } from "@/components/landing/landing-workflow";
import { SmoothScrollProvider } from "@/components/landing/smooth-scroll-provider";

export const metadata: Metadata = {
  title: "Nexora AI — Enterprise RAG Document Intelligence Platform",
  description:
    "Upload PDF, DOCX, and Excel documents, enforce document-level permissions, and get accurate AI answers with verifiable page citations.",
  keywords: [
    "Nexora AI",
    "Enterprise RAG",
    "Retrieval-Augmented Generation",
    "Document Q&A",
    "pgvector",
    "PDF AI Chat",
    "Source Citations",
  ],
  openGraph: {
    title: "Nexora AI — Enterprise RAG Document Intelligence Platform",
    description:
      "Ask questions across private PDF, DOCX, and Excel files with accurate source citations and access control.",
    type: "website",
  },
};

export default function LandingPage() {
  return (
    <SmoothScrollProvider>
      <div className="flex min-h-screen flex-col bg-background font-[family-name:var(--font-ubuntu)] text-foreground dark:bg-[#020307]">
        <LandingNavbar />
        <main className="flex-1">
          <LandingHero />
          <LandingWorkflow />
          <LandingChallenge />
          <LandingFeatures />
          <LandingPricing />
        </main>
        <LandingFooter />
      </div>
    </SmoothScrollProvider>
  );
}
