"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { AppNavbar } from "@/components/layout/app-navbar";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileBottomBar, MobileNavDrawer } from "@/components/layout/mobile-nav";
import { fetchBackendHealth } from "@/lib/api";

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
 * Responsive application workspace shell combining Sidebar, Navbar,
 * Mobile Navigation Drawer, Mobile Bottom Bar, and subtle page transitions.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);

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

  useEffect(() => {
    let active = true;
    async function checkHealth() {
      try {
        const res = await fetchBackendHealth();
        if (active) {
          setBackendHealthy(res.status === "ok" && res.database.status === "connected");
        }
      } catch {
        if (active) setBackendHealthy(false);
      }
    }
    void checkHealth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative flex min-h-screen w-full bg-background text-foreground">
      <AppSidebar
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        backendHealthy={backendHealthy}
      />

      <MobileNavDrawer open={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppNavbar onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 md:pb-10">
          {children}
        </main>
      </div>

      <MobileBottomBar onOpenMore={() => setMobileOpen(true)} />
    </div>
  );
}
