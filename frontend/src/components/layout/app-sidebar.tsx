"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "framer-motion";
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { getVisibleNavItems, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function getUserInitials(name?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NX";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Desktop Collapsible Sidebar (256px <-> 76px).
 * Separates Workspace and System navigation links cleanly.
 */
export function AppSidebar({
  collapsed,
  onToggleCollapse,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibleItems = getVisibleNavItems(user?.role);
  const workspaceItems = visibleItems.filter((item) => item.section === "workspace");
  const systemItems = visibleItems.filter((item) => item.section === "system");

  return (
    <MotionConfig reducedMotion="user">
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ duration: 0.2, ease: "easeInOut" }}
        aria-label="Primary Sidebar"
        className="hidden lg:flex shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)]/55 dark:bg-[var(--card)]/90 backdrop-blur-xl"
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

      {/* Workspace Account Profile Card */}
      <div className="border-t border-[var(--border)] p-3">
        <Link
          href="/settings"
          title="Account & Workspace Preferences"
          className={cn(
            "group flex items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)]/90 px-2.5 py-2 text-xs transition-all hover:border-[var(--primary)] hover:shadow-xs",
            collapsed && "justify-center border-transparent bg-transparent px-0 hover:border-transparent hover:shadow-none"
          )}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--primary)]/35 bg-gradient-to-br from-[#8db9f0]/40 via-[#e9e8f8] to-[#f5b69e]/45 font-[family-name:var(--font-jakarta)] text-xs font-bold text-slate-900 shadow-2xs dark:from-[#8db9f0]/25 dark:via-[#1e293b] dark:to-[#f5b69e]/25 dark:text-slate-100">
            {getUserInitials(user?.full_name)}
          </span>
          {!collapsed ? (
            <>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate font-semibold text-[var(--foreground)]">
                    {user?.full_name ?? "Workspace User"}
                  </p>
                  {user?.role ? (
                    <span className="shrink-0 rounded bg-[var(--surface)] px-1.5 py-[1px] font-mono text-[9px] font-semibold text-[var(--primary-deep)] uppercase">
                      {user.role}
                    </span>
                  ) : null}
                </div>
                <p className="truncate text-[11px] text-[var(--muted-foreground)]">
                  {user?.email ?? "Manage workspace preferences"}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--primary-deep)]" />
            </>
          ) : null}
        </Link>
      </div>
      </motion.aside>
    </MotionConfig>
  );
}

function SidebarGroup({
  label,
  items,
  pathname,
  collapsed,
}: {
  label: string;
  items: NavItem[];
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
                transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.8 }}
                className="absolute inset-0 rounded-xl border border-white/80 bg-gradient-to-b from-white/95 via-[#e9e8f8]/75 to-[#8db9f0]/25 shadow-[0_6px_18px_-6px_rgba(37,99,235,0.22),inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-[var(--primary)]/50 dark:from-[#8db9f0]/28 dark:via-[#1e293b]/85 dark:to-[#f5b69e]/15 dark:shadow-[0_6px_18px_-6px_rgba(141,185,240,0.3),inset_0_1px_0_rgba(255,255,255,0.18)]"
              />
            ) : null}
            <Icon
              className={cn(
                "relative z-10 h-4 w-4 shrink-0 transition-transform",
                active && "scale-105 text-[var(--primary-deep)]"
              )}
            />
            {!collapsed ? (
              <span className="relative z-10 truncate">{item.title}</span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
