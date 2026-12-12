"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, X } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

/** Slide-over navigation drawer for mobile and tablet screens (< lg) */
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-72 flex-col border-r border-[var(--border)] bg-[var(--card)] shadow-2xl">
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

            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {NAV_ITEMS.filter(
                (item) => !item.adminOnly || user?.role === "admin"
              ).map((item) => {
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
                      "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-[var(--primary)]/75 dark:bg-[var(--primary)]/25 text-[var(--primary-foreground)] dark:text-[var(--foreground)] border border-[var(--primary)]"
                        : "text-[var(--muted-foreground)] hover:bg-[var(--surface)]/75 hover:text-[var(--foreground)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{item.title}</span>
                    <span className="font-mono text-[10px] opacity-75">
                      {item.phaseLabel}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {user ? (
              <div className="border-t border-[var(--border)] p-3 space-y-2.5">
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
      </aside>
    </div>
  );
}

/** Mobile bottom quick navigation bar (< md screens) with iPhone safe-area padding */
export function MobileBottomBar({
  onOpenMore,
}: {
  onOpenMore: () => void;
}) {
  const pathname = usePathname();
  const quickRoutes = NAV_ITEMS.slice(0, 4);

  return (
    <nav
      aria-label="Mobile Quick Navigation"
      className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-[var(--border)] bg-[var(--card)]/95 px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      {quickRoutes.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium transition-colors touch-manipulation",
              active
                ? "bg-[var(--primary)]/20 text-[var(--primary-deep)] font-semibold"
                : "text-[var(--muted-foreground)]"
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{item.title.split(" ")[0]}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onOpenMore}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium text-[var(--muted-foreground)] touch-manipulation"
      >
        <span className="flex h-4 w-4 items-center justify-center font-bold">
          ···
        </span>
        <span>More</span>
      </button>
    </nav>
  );
}
