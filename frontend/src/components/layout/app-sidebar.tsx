"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { NAV_ITEMS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  backendHealthy: boolean | null;
}

/**
 * Desktop Collapsible Sidebar (256px <-> 76px).
 * Separates Workspace and System navigation links cleanly.
 */
export function AppSidebar({
  collapsed,
  onToggleCollapse,
  backendHealthy,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === "admin"
  );
  const workspaceItems = visibleItems.filter((item) => item.section === "workspace");
  const systemItems = visibleItems.filter((item) => item.section === "system");

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 76 : 256 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      aria-label="Primary Sidebar"
      className="hidden lg:flex shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]/55 dark:bg-[var(--card)]/90 backdrop-blur-md"
    >
      {/* Sidebar Brand & Collapse Button */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-[var(--border)] px-3.5",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <NexoraLogo compact={collapsed} />
        {!collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--card)] hover:text-[var(--foreground)]"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {collapsed ? (
        <div className="flex justify-center border-b border-[var(--border)] py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="rounded-lg p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--card)] hover:text-[var(--foreground)]"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Navigation Sections */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <SidebarGroup
          label="Workspace"
          items={workspaceItems}
          pathname={pathname}
          collapsed={collapsed}
        />
        <SidebarGroup
          label="System"
          items={systemItems}
          pathname={pathname}
          collapsed={collapsed}
        />
      </nav>

      {/* Live API & DB Indicator */}
      <div className="border-t border-[var(--border)] p-3">
        <Link
          href="/status"
          title="View live system diagnostics"
          className={cn(
            "flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)]/85 px-3 py-2.5 text-xs transition-colors hover:border-[var(--primary)]",
            collapsed && "justify-center px-0"
          )}
        >
          <span
            className={cn(
              "h-2.5 w-2.5 shrink-0 rounded-full",
              backendHealthy === true
                ? "bg-emerald-500"
                : backendHealthy === false
                  ? "bg-[var(--warm)]"
                  : "bg-[var(--primary)] animate-pulse"
            )}
          />
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-[var(--foreground)]">
                {backendHealthy === true
                  ? "API & DB Online"
                  : backendHealthy === false
                    ? "Backend Offline"
                    : "Checking Health..."}
              </p>
              <p className="truncate font-mono text-[10px] text-[var(--muted-foreground)]">
                v0.1.0 · System Status
              </p>
            </div>
          ) : null}
        </Link>
      </div>
    </motion.aside>
  );
}

function SidebarGroup({
  label,
  items,
  pathname,
  collapsed,
}: {
  label: string;
  items: typeof NAV_ITEMS;
  pathname: string;
  collapsed: boolean;
}) {
  return (
    <div className="space-y-1">
      {!collapsed ? (
        <p className="px-3 pb-1 font-mono text-[10px] font-semibold tracking-wider text-[var(--muted-foreground)] uppercase">
          {label}
        </p>
      ) : null}

      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.title : undefined}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              collapsed && "justify-center px-0",
              active
                ? "text-[var(--primary-foreground)] dark:text-[var(--foreground)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--card)]/75 hover:text-[var(--foreground)]"
            )}
          >
            {active ? (
              <motion.span
                layoutId="nexora-sidebar-active"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-[var(--primary)]/75 dark:bg-[var(--primary)]/25 border border-[var(--primary)]"
              />
            ) : null}
            <Icon className="relative z-10 h-4 w-4 shrink-0" />
            {!collapsed ? (
              <span className="relative z-10 truncate">{item.title}</span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
