"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, LogOut, Menu, Search, UserCheck } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraTileMark } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getNavItemByPath, getVisibleNavItems } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppNavbarProps {
  onOpenMobileMenu: () => void;
}

/**
 * Floating frosted Studio capsule top bar inspired by the Landing Dynamic-Island header:
 * combines tilted [N][AI] emblem (on mobile), active route Space Grotesk badge,
 * Ctrl+K Quick Navigation search pill, circular ghost ThemeToggle, user badge, and Logout.
 */
export function AppNavbar({ onOpenMobileMenu }: AppNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  const currentNav = getNavItemByPath(pathname);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredItems = getVisibleNavItems(user?.role).filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  const handleNavigate = (href: string) => {
    setSearchOpen(false);
    setQuery("");
    router.push(href);
  };

  return (
    <>
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-3.5">
        <header
          className={cn(
            "mx-auto flex h-[58px] max-w-6xl items-center justify-between gap-3 rounded-full px-3 sm:px-4 backdrop-blur-xl transition-colors",
            "border border-[var(--border)]/90 bg-[radial-gradient(65%_140%_at_50%_0%,rgba(255,255,255,0.98),rgba(235,241,252,0.86)_75%)] shadow-[0_14px_34px_-14px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)]",
            "dark:border-white/[0.11] dark:bg-[radial-gradient(60%_145%_at_50%_0%,rgba(255,255,255,0.11),rgba(13,15,21,0.84)_72%)] dark:shadow-[0_18px_44px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12)]"
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-white/80 text-[var(--foreground)] transition-colors hover:border-[var(--primary)] lg:hidden dark:border-white/15 dark:bg-white/[0.06] dark:text-white cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="shrink-0 pl-0.5 lg:hidden">
              <NexoraTileMark size="sm" />
            </div>

            <div className="min-w-0 pl-0.5 sm:pl-1.5">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-[family-name:var(--font-crimson)] text-[19px] leading-none font-bold tracking-tight text-[var(--foreground)] sm:text-[21px] dark:text-white">
                  {currentNav?.title ?? "Nexora AI"}
                </h1>
                {currentNav ? (
                  <Badge
                    variant="warm"
                    className="hidden sm:inline-flex font-[family-name:var(--font-space)] font-semibold tracking-wider text-[9.5px] uppercase"
                  >
                    {currentNav.phaseLabel}
                  </Badge>
                ) : null}
              </div>
              <p className="hidden truncate font-[family-name:var(--font-ubuntu)] text-[11px] italic text-[var(--muted-foreground)] md:block dark:text-white/55">
                {currentNav?.description ?? "Enterprise RAG Platform"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border)]/85 bg-white/75 px-3 font-[family-name:var(--font-outfit)] text-xs font-medium text-[var(--muted-foreground)] transition-all hover:border-[var(--primary)] hover:text-[var(--foreground)] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white/70 dark:hover:border-white/25 dark:hover:text-white cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Jump...</span>
              <kbd className="hidden rounded-full border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[9.5px] md:inline dark:border-white/15 dark:bg-white/[0.06] dark:text-white/75">
                Ctrl K
              </kbd>
            </button>

            <ThemeToggle className="h-8 w-8 rounded-full border-transparent bg-transparent hover:bg-[var(--surface)]/80 dark:hover:bg-white/[0.08]" />

            {user ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <div className="flex items-center gap-2 rounded-full border border-[var(--border)]/80 bg-white/75 px-2.5 py-1 dark:border-white/[0.1] dark:bg-white/[0.04]">
                  <UserCheck className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                  <span className="max-w-28 truncate font-[family-name:var(--font-outfit)] text-xs font-semibold text-[var(--foreground)] dark:text-white">
                    {user.full_name}
                  </span>
                  <Badge
                    variant={user.role === "admin" ? "warm" : "primary"}
                    className="font-[family-name:var(--font-space)] font-semibold tracking-wider text-[9px] uppercase"
                  >
                    {user.role}
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={loggingOut}
                  onClick={() => void handleLogout()}
                  aria-label="Log out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Logout</span>
                </Button>
              </div>
            ) : null}
          </div>
        </header>
      </div>

      <Dialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setQuery("");
        }}
        title="Quick Navigation"
        description="Jump instantly to any Nexora AI workspace module."
      >
        <div className="space-y-3">
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && filteredItems[0]) {
                handleNavigate(filteredItems[0].href);
              }
            }}
            placeholder="Search pages (e.g., Documents, AI Chat, Analytics)..."
            aria-label="Search navigation routes"
          />

          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {filteredItems.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--muted-foreground)]">
                No matching modules found.
              </p>
            ) : (
              filteredItems.map((item) => {
                const Icon = item.icon;
                const isCurrent = pathname === item.href;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleNavigate(item.href)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer",
                      isCurrent
                        ? "border-[#8db9f0]/60 bg-[#8db9f0]/15 text-[var(--foreground)] dark:text-white"
                        : "border-transparent hover:border-[var(--border)] hover:bg-[var(--surface)]/75 dark:hover:border-white/10 dark:hover:bg-white/[0.04]"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0 text-[#2563eb] dark:text-[#8db9f0]" />
                      <div className="min-w-0">
                        <p className="truncate font-[family-name:var(--font-outfit)] text-sm font-semibold text-[var(--foreground)] dark:text-white">
                          {item.title}
                        </p>
                        <p className="truncate font-[family-name:var(--font-ubuntu)] text-xs text-[var(--muted-foreground)] dark:text-white/60">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
