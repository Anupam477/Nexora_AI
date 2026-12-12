"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, LogOut, Menu, Search, UserCheck } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getNavItemByPath, NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppNavbarProps {
  onOpenMobileMenu: () => void;
}

/**
 * Sticky top navigation bar with mobile drawer trigger, active route badge,
 * working Quick Navigation Command Search (Ctrl+K), and ThemeToggle.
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

  const filteredItems = NAV_ITEMS.filter((item) => {
    if (item.adminOnly && user?.role !== "admin") return false;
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
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--card)]/80 px-4 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 text-[var(--foreground)] transition-colors hover:bg-[var(--surface)] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-[family-name:var(--font-jakarta)] text-base font-semibold text-[var(--foreground)] sm:text-lg">
                {currentNav?.title ?? "Nexora AI"}
              </h1>
              {currentNav ? (
                <Badge variant="warm" className="hidden sm:inline-flex font-mono text-[10px]">
                  {currentNav.phaseLabel}
                </Badge>
              ) : null}
            </div>
            <p className="hidden truncate text-xs text-[var(--muted-foreground)] sm:block">
              {currentNav?.description ?? "Enterprise RAG Platform"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/55 px-3 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:border-[var(--primary)] hover:text-[var(--foreground)]"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Quick Jump...</span>
            <kbd className="hidden rounded border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 font-mono text-[10px] md:inline">
              Ctrl K
            </kbd>
          </button>

          <ThemeToggle />

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)]/65 px-2.5 py-1.5">
                <UserCheck className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                <span className="max-w-28 truncate text-xs font-semibold text-[var(--foreground)]">
                  {user.full_name}
                </span>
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

      <Dialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setQuery("");
        }}
        title="Quick Navigation"
        description="Type to jump instantly to any Nexora AI workspace module."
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

          <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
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
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                      isCurrent
                        ? "bg-[var(--primary)]/25 text-[var(--foreground)]"
                        : "hover:bg-[var(--surface)]/75"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0 text-[var(--primary-deep)]" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-[var(--muted-foreground)]">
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
