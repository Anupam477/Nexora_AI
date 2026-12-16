"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";

import { AppNavbar } from "@/components/layout/app-navbar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileBottomBar, MobileNavDrawer } from "@/components/layout/mobile-nav";

const SIDEBAR_STORAGE_KEY = "nexora-sidebar-collapsed";
const sidebarListeners = new Set<() => void>();

function subscribeSidebar(cb: () => void) {
  sidebarListeners.add(cb);
  return () => {
    sidebarListeners.delete(cb);
  };
}

function getSidebarSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function getSidebarServerSnapshot(): boolean {
  return false;
}

/**
 * Studio workspace shell uniting obsidian/porcelain canvas lighting,
 * collapsible frosted sidebar, floating Dynamic-Island-inspired top bar, and mobile liquid dock.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );

  const toggleCollapse = useCallback(() => {
    const next = !getSidebarSnapshot();
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    sidebarListeners.forEach((listener) => listener());
  }, []);

  return (
    <div className="relative flex min-h-screen w-full bg-[#f8fafe] font-[family-name:var(--font-ubuntu)] text-foreground dark:bg-[#020307]">
      {/* Studio atmospheric hairline grid & subtle volumetric corner rays */}
      <div
        aria-hidden="true"
        className="studio-hero-grid pointer-events-none fixed inset-0 opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-36 left-1/4 h-[420px] w-[420px] rounded-full bg-[#8db9f0]/14 blur-3xl dark:bg-[#8db9f0]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 right-[-6%] h-[380px] w-[380px] rounded-full bg-[#f5b69e]/14 blur-3xl dark:bg-[#f5b69e]/8"
      />

      <AppSidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <AppNavbar onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-28 sm:px-6 sm:py-7 md:pb-10">
          {children}
        </main>
      </div>

      <MobileBottomBar onOpenMore={() => setMobileOpen(true)} />
    </div>
  );
}
