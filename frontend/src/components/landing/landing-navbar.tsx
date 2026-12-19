"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { RollingPillButton } from "@/components/landing/studio-primitives";
import { NexoraTileMark } from "@/components/layout/nexora-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const LANDING_LINKS = [
  { label: "Workbench", href: "#live-preview" },
  { label: "Architecture", href: "#how-it-works" },
  { label: "Capabilities", href: "#features" },
  { label: "Use Cases", href: "#tiers" },
];

const COMPACT_WIDTH = 268;
const EASE_SILK: [number, number, number, number] = [0.22, 1, 0.36, 1];

const SPRING_Y = {
  type: "spring" as const,
  stiffness: 170,
  damping: 26,
  mass: 0.85,
};

const SPRING_WIDTH = {
  type: "spring" as const,
  stiffness: 120,
  damping: 22,
  mass: 0.9,
};

/**
 * Silky GPU-composited Dynamic-Island capsule navbar matching the Dialedweb reference video:
 * 1. Glides in smoothly centered as a compact frosted pill ([N][AI] + CTA pill) via critically-damped spring physics.
 * 2. Seamlessly expands horizontally outward from center with spring deceleration (zero layout-reflow hiccups).
 * 3. Stagger-reveals centered section links left-to-right via GPU-only opacity & y motion.
 * 4. Separates GPU hide/reveal (`visible`) from horizontal morph (`expanded`) so scroll retraction & replay feel liquid smooth.
 */
export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [utilitiesVisible, setUtilitiesVisible] = useState(false);
  const [expandedMaxWidth, setExpandedMaxWidth] = useState(1120);

  const visibleRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const utilTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrollY = useRef(0);
  const accumDeltaRef = useRef(0);

  const { isAuthenticated } = useAuth();
  const ctaHref = isAuthenticated ? "/dashboard" : "/signup";
  const ctaLabel = isAuthenticated ? "Workspace" : "Get Started";

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (utilTimerRef.current) {
      clearTimeout(utilTimerRef.current);
      utilTimerRef.current = null;
    }
  }, []);

  const scheduleExpand = useCallback(
    (delayMs: number) => {
      timerRef.current = setTimeout(() => {
        setExpanded(true);
        timerRef.current = null;
        utilTimerRef.current = setTimeout(() => {
          setUtilitiesVisible(true);
          utilTimerRef.current = null;
        }, 220);
      }, delayMs);
    },
    []
  );

  const triggerUnfurl = useCallback(() => {
    clearTimers();
    visibleRef.current = true;
    setUtilitiesVisible(false);
    setExpanded(false);
    setVisible(true);
    scheduleExpand(260);
  }, [clearTimers, scheduleExpand]);

  const hideNavbar = useCallback(() => {
    clearTimers();
    visibleRef.current = false;
    setVisible(false);
    // Reset silently after fade-out finishes so the next scroll-up replays the fluid unfurl
    timerRef.current = setTimeout(() => {
      if (!visibleRef.current) {
        setUtilitiesVisible(false);
        setExpanded(false);
      }
      timerRef.current = null;
    }, 300);
  }, [clearTimers]);

  // Measure safe expanded pixel width for smooth numeric width interpolation across desktop & mobile
  useEffect(() => {
    const updateWidth = () => {
      const vw = window.innerWidth;
      const horizontalPad = vw >= 640 ? 48 : 32;
      setExpandedMaxWidth(Math.min(1120, Math.max(COMPACT_WIDTH, vw - horizontalPad)));
    };
    updateWidth();
    window.addEventListener("resize", updateWidth, { passive: true });
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  // Initial seamless mount choreography (compact drop -> horizontal expand -> sequential links)
  useEffect(() => {
    lastScrollY.current = window.scrollY;
    scheduleExpand(280);
    return () => clearTimers();
  }, [clearTimers, scheduleExpand]);

  // Directional scroll listener with accumulator for smooth trackpad & Edge precision scrolling
  useEffect(() => {
    const onScroll = () => {
      if (mobileOpen) return;
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY.current;
      lastScrollY.current = currentY;

      if (delta !== 0) {
        if ((delta > 0 && accumDeltaRef.current < 0) || (delta < 0 && accumDeltaRef.current > 0)) {
          accumDeltaRef.current = delta;
        } else {
          accumDeltaRef.current += delta;
        }
      }

      if (currentY <= 56) {
        if (!visibleRef.current) {
          accumDeltaRef.current = 0;
          triggerUnfurl();
        }
        return;
      }

      if (currentY > 100 && accumDeltaRef.current > 28 && visibleRef.current) {
        accumDeltaRef.current = 0;
        hideNavbar();
      } else if (accumDeltaRef.current < -16 && !visibleRef.current) {
        accumDeltaRef.current = 0;
        triggerUnfurl();
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileOpen, hideNavbar, triggerUnfurl]);

  const showExpanded = expanded || mobileOpen;
  const isShown = visible || mobileOpen;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-3.5 sm:px-6 sm:pt-4">
      {/* Top-center ambient spotlight halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-1/2 h-20 w-[480px] -translate-x-1/2 rounded-full bg-white/[0.08] blur-2xl dark:bg-white/[0.11]"
      />

      <motion.div
        initial={{ opacity: 0, y: -72, scale: 0.96, maxWidth: COMPACT_WIDTH }}
        animate={{
          opacity: isShown ? 1 : 0,
          y: isShown ? 0 : -84,
          scale: isShown ? 1 : 0.97,
          maxWidth: showExpanded ? expandedMaxWidth : COMPACT_WIDTH,
        }}
        transition={{
          opacity: { duration: 0.28, ease: EASE_SILK },
          y: SPRING_Y,
          scale: { duration: 0.35, ease: EASE_SILK },
          maxWidth: SPRING_WIDTH,
        }}
        style={{ willChange: "transform, opacity, max-width" }}
        className={cn(
          "mx-auto w-full transform-gpu",
          isShown ? "pointer-events-auto" : "pointer-events-none"
        )}
      >
        <div
          className={cn(
            "relative flex h-[62px] items-center justify-between gap-3 overflow-hidden rounded-full px-3.5 sm:px-4 backdrop-blur-xl transition-colors duration-300",
            "border border-[var(--border)]/90 bg-[radial-gradient(65%_140%_at_50%_0%,rgba(255,255,255,0.98),rgba(235,241,252,0.86)_75%)] shadow-[0_18px_42px_-16px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.95)]",
            "dark:border-white/[0.11] dark:bg-[radial-gradient(60%_145%_at_50%_0%,rgba(255,255,255,0.13),rgba(14,16,22,0.86)_72%)] dark:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.14)]"
          )}
        >
          {/* Left: Iconic Tilted Dual-Tile 3D Emblem */}
          <Link
            href="/"
            title="Nexora AI Home"
            aria-label="Nexora AI Home"
            className="group relative z-10 flex shrink-0 items-center pl-1"
          >
            <span className="sr-only">Nexora AI</span>
            <NexoraTileMark />
          </Link>

          {/* Center: Compositor-Only Sequentially Staggered Navigation Links */}
          <nav
            aria-label="Landing page sections"
            className="hidden items-center font-[family-name:var(--font-outfit)] md:flex md:gap-2 lg:absolute lg:left-1/2 lg:-translate-x-1/2 lg:gap-3"
          >
            <AnimatePresence>
              {showExpanded
                ? LANDING_LINKS.map((link, index) => (
                    <motion.a
                      key={link.href}
                      href={link.href}
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.14 } }}
                      transition={{
                        duration: 0.42,
                        delay: 0.12 + index * 0.08,
                        ease: EASE_SILK,
                      }}
                      className="whitespace-nowrap rounded-full px-3 py-1.5 text-[14px] font-normal tracking-[-0.01em] text-[var(--muted-foreground)] transition-colors duration-250 hover:bg-slate-900/[0.05] hover:text-[var(--foreground)] dark:text-white/80 dark:hover:bg-white/[0.07] dark:hover:text-white"
                    >
                      {link.label}
                    </motion.a>
                  ))
                : null}
            </AnimatePresence>
          </nav>

          {/* Right Controls: Non-Reflowing Fade-In Utilities + Nested Arrow CTA Pill */}
          <div className="relative z-10 hidden shrink-0 items-center gap-2 font-[family-name:var(--font-outfit)] md:flex">
            <AnimatePresence>
              {utilitiesVisible ? (
                <motion.div
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.34, ease: EASE_SILK }}
                  className="flex items-center gap-1.5"
                >
                  <ThemeToggle className="h-8 w-8 shrink-0 rounded-full border-transparent bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--surface)]/80 hover:text-[var(--foreground)] dark:text-white/65 dark:hover:bg-white/[0.08] dark:hover:text-white" />
                  {!isAuthenticated ? (
                    <Link
                      href="/login"
                      className="whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium text-[var(--muted-foreground)] transition-colors duration-250 hover:text-[var(--foreground)] dark:text-white/70 dark:hover:text-white"
                    >
                      Sign in
                    </Link>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>

            <Link
              href={ctaHref}
              className={cn(
                "group inline-flex h-[42px] shrink-0 items-center gap-3 rounded-full border pr-1.5 pl-4 text-[13.5px] font-medium transition-all duration-300",
                "border-slate-900/15 bg-slate-900 text-white shadow-sm hover:bg-slate-800",
                "dark:border-white/[0.15] dark:bg-[radial-gradient(120%_120%_at_50%_0%,rgba(255,255,255,0.09),rgba(14,16,22,0.72))] dark:text-white dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.18),0_4px_20px_rgba(0,0,0,0.45)] dark:hover:border-white/30 dark:hover:bg-white/[0.08]"
              )}
            >
              <span className="relative inline-flex h-5 flex-col overflow-hidden whitespace-nowrap leading-5">
                <span className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-full">
                  {ctaLabel}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-full"
                >
                  {ctaLabel}
                </span>
              </span>
              <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-white text-slate-950 transition-transform duration-300 ease-out group-hover:rotate-12">
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.2]" />
              </span>
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="relative z-10 flex shrink-0 items-center gap-1.5 md:hidden">
            <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-transparent" />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] dark:border-white/15 dark:bg-white/5"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Smooth Mobile Floating Dropdown */}
        <AnimatePresence>
          {mobileOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.24, ease: EASE_SILK }}
              className="mt-2 overflow-hidden rounded-3xl border border-[var(--border)] bg-white/95 p-4 shadow-xl backdrop-blur-xl md:hidden dark:border-white/12 dark:bg-[#0d0f15]/95"
            >
              <div className="flex flex-col gap-1.5 font-[family-name:var(--font-outfit)]">
                {LANDING_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface)] dark:text-white dark:hover:bg-white/5"
                  >
                    {link.label}
                  </a>
                ))}
                <div className="mt-2 flex flex-col gap-2 border-t border-[var(--border)] pt-3 dark:border-white/10">
                  {!isAuthenticated ? (
                    <Link
                      href="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex h-10 items-center justify-center rounded-full border border-[var(--border)] text-sm font-semibold text-[var(--foreground)] dark:border-white/15 dark:text-white"
                    >
                      Sign in
                    </Link>
                  ) : null}
                  <RollingPillButton
                    href={ctaHref}
                    label={isAuthenticated ? "Open Workspace" : "Get Started Free"}
                    variant="contrast"
                    className="w-full justify-between"
                  />
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </header>
  );
}
