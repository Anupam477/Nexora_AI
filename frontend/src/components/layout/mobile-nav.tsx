"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LogOut, MoreHorizontal, X } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getVisibleNavItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

const SHORT_TAB_LABELS: Record<string, string> = {
  "/dashboard": "Home",
  "/documents": "Docs",
  "/chat": "AI Chat",
  "/history": "History",
};

/** Slide-over liquid glass navigation drawer for mobile and tablet screens (< lg) */
export function MobileNavDrawer({ open, onClose }: MobileNavDrawerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    onClose();
    router.replace("/login");
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onClose}
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
              aria-hidden="true"
            />

            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-10 flex h-full w-72 flex-col border-r border-white/30 bg-[var(--card)]/90 shadow-2xl backdrop-blur-2xl dark:border-white/10"
            >
              <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
                <NexoraLogo />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-[var(--muted-foreground)] hover:bg-[var(--surface)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 space-y-1.5 overflow-y-auto p-3">
                {getVisibleNavItems(user?.role).map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "text-[var(--foreground)] font-semibold"
                          : "text-[var(--muted-foreground)] hover:bg-[var(--surface)]/75 hover:text-[var(--foreground)]"
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId="nexora-drawer-liquid-tab"
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                          className="absolute inset-0 rounded-xl border border-white/75 bg-gradient-to-r from-[#8db9f0]/28 via-[#e9e8f8]/70 to-[#f5b69e]/22 shadow-xs dark:border-[var(--primary)]/50 dark:from-[#8db9f0]/25 dark:via-[#1e293b]/90 dark:to-[#f5b69e]/15"
                        />
                      ) : null}
                      <Icon
                        className={cn(
                          "relative z-10 h-4 w-4 shrink-0",
                          active && "text-[var(--primary-deep)]"
                        )}
                      />
                      <span className="relative z-10 flex-1">{item.title}</span>
                      <span className="relative z-10 font-mono text-[10px] opacity-75">
                        {item.phaseLabel}
                      </span>
                    </Link>
                  );
                })}
              </nav>

              {user ? (
                <div className="space-y-2.5 border-t border-[var(--border)] p-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface)]/70 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                        {user.full_name}
                      </p>
                      <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                        {user.email}
                      </p>
                    </div>
                    <Badge
                      variant={user.role === "admin" ? "warm" : "primary"}
                      className="font-mono text-[10px] uppercase"
                    >
                      {user.role}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleLogout()}
                    className="w-full"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </Button>
                </div>
              ) : null}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </MotionConfig>
  );
}

/**
 * Floating iOS-style Liquid Glass Bottom Tab Dock (< md screens)
 * with fluid elastic active pill and safe-area iPhone padding.
 */
export function MobileBottomBar({
  onOpenMore,
}: {
  onOpenMore: () => void;
}) {
  const pathname = usePathname();
  const quickRoutes = getVisibleNavItems().slice(0, 4);

  return (
    <MotionConfig reducedMotion="user">
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] md:hidden">
        <nav
          aria-label="Mobile Quick Navigation"
          data-testid="mobile-liquid-dock"
          className={cn(
            "pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-1 rounded-[28px] border border-white/70 bg-[var(--card)]/75 p-1.5 backdrop-blur-2xl",
            "shadow-[0_14px_34px_-10px_rgba(37,99,235,0.24),inset_0_1px_1px_rgba(255,255,255,0.8)]",
            "dark:border-white/15 dark:bg-[var(--card)]/75 dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.14)]"
          )}
        >
          {quickRoutes.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const label = SHORT_TAB_LABELS[item.href] ?? item.title.split(" ")[0];

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1.5 py-1 text-[10.5px] font-medium transition-colors touch-manipulation",
                  active
                    ? "font-semibold text-[var(--foreground)]"
                    : "text-[var(--muted-foreground)]"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="nexora-mobile-liquid-tab"
                    transition={{
                      type: "spring",
                      stiffness: 430,
                      damping: 30,
                      mass: 0.78,
                    }}
                    className={cn(
                      "absolute inset-0 rounded-[22px] border border-white/85 bg-gradient-to-b from-white/95 via-[#e9e8f8]/80 to-[#8db9f0]/30",
                      "shadow-[0_6px_16px_-6px_rgba(37,99,235,0.28),inset_0_1px_1px_rgba(255,255,255,0.95)]",
                      "dark:border-[var(--primary)]/50 dark:from-[#8db9f0]/30 dark:via-[#1e293b]/90 dark:to-[#f5b69e]/20 dark:shadow-[0_8px_20px_-6px_rgba(141,185,240,0.35),inset_0_1px_0_rgba(255,255,255,0.2)]"
                    )}
                  />
                ) : null}

                <motion.span
                  animate={{ scale: active ? 1.1 : 1, y: active ? -0.5 : 0 }}
                  transition={{ type: "spring", stiffness: 360, damping: 24 }}
                  className="relative z-10"
                >
                  <Icon
                    className={cn(
                      "h-4 w-4",
                      active && "text-[var(--primary-deep)]"
                    )}
                  />
                </motion.span>
                <span className="relative z-10 whitespace-nowrap">{label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={onOpenMore}
            className="flex min-h-[46px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1.5 py-1 text-[10.5px] font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] touch-manipulation cursor-pointer"
          >
            <MoreHorizontal className="h-4 w-4" />
            <span className="whitespace-nowrap">More</span>
          </button>
        </nav>
      </div>
    </MotionConfig>
  );
}
