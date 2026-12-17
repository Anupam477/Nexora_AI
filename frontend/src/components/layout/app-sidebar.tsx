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
 * Collapsible Studio Sidebar Rail (256px <-> 76px) aligned with Landing's
 * frosted obsidian/porcelain design language and tilted [N][AI] emblem.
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
        transition={{ type: "spring", stiffness: 280, damping: 28, mass: 0.85 }}
        aria-label="Primary Sidebar"
        className="relative z-20 hidden shrink-0 flex-col border-r border-[var(--border)]/85 bg-white/75 backdrop-blur-xl lg:flex dark:border-white/[0.08] dark:bg-[#090b11]/88"
      >
        {/* Sidebar Brand & Collapse Toggle */}
        <div
          className={cn(
            "flex h-[68px] items-center border-b border-[var(--border)]/75 px-4 dark:border-white/[0.07]",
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
              className="rounded-full border border-transparent p-1.5 text-[var(--muted-foreground)] transition-colors hover:border-[var(--border)] hover:bg-[var(--surface)]/70 hover:text-[var(--foreground)] dark:hover:border-white/15 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-[var(--border)]/75 py-2.5 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-full p-1.5 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--foreground)] dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {/* Navigation Sections */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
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
        <div className="border-t border-[var(--border)]/75 p-3 dark:border-white/[0.07]">
          <Link
            href="/settings"
            title="Account & Workspace Preferences"
            className={cn(
              "group flex items-center gap-2.5 rounded-2xl border border-[var(--border)]/85 bg-white/85 px-2.5 py-2 text-xs transition-all hover:border-[var(--primary)]/70 dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:border-white/25",
              collapsed && "justify-center border-transparent bg-transparent px-0 hover:border-transparent"
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--primary)]/35 bg-gradient-to-br from-[#8db9f0]/35 via-[#e9e8f8] to-[#f5b69e]/45 font-[family-name:var(--font-outfit)] text-xs font-extrabold text-slate-900 shadow-2xs dark:border-white/20 dark:from-[#262d3d] dark:via-[#141822] dark:to-[#07090d] dark:text-white">
              {getUserInitials(user?.full_name)}
            </span>
            {!collapsed ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-[family-name:var(--font-outfit)] font-semibold text-[var(--foreground)] dark:text-white">
                      {user?.full_name ?? "Workspace User"}
                    </p>
                    {user?.role ? (
                      <span className="shrink-0 rounded-full bg-[#8db9f0]/20 px-1.5 py-[1px] font-[family-name:var(--font-space)] font-semibold text-[8.5px] font-semibold text-[#2563eb] uppercase dark:bg-[#8db9f0]/15 dark:text-[#8db9f0]">
                        {user.role}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-[11px] text-[var(--muted-foreground)] dark:text-white/55">
                    {user?.email ?? "Manage preferences"}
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
        <p className="px-3 pb-1.5 font-[family-name:var(--font-space)] font-semibold text-[10px] font-medium tracking-[0.14em] text-[var(--muted-foreground)] uppercase dark:text-white/45">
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
              "relative flex items-center gap-3 rounded-full px-3.5 py-2.5 font-[family-name:var(--font-outfit)] text-[13.5px] font-medium transition-colors",
              collapsed && "justify-center rounded-2xl px-0",
              active
                ? "font-semibold text-[var(--foreground)] dark:text-white"
                : "text-[var(--muted-foreground)] hover:bg-slate-900/[0.04] hover:text-[var(--foreground)] dark:text-white/65 dark:hover:bg-white/[0.05] dark:hover:text-white"
            )}
          >
            {active ? (
              <motion.span
                layoutId="nexora-sidebar-active"
                transition={{ type: "spring", stiffness: 400, damping: 30, mass: 0.8 }}
                className={cn(
                  "absolute inset-0 border border-white/95 bg-gradient-to-b from-white via-[#f2f4fc] to-[#e9e8f8]",
                  "shadow-[0_6px_18px_-6px_rgba(37,99,235,0.22),inset_0_1px_1px_rgba(255,255,255,0.95)]",
                  "dark:border-white/[0.14] dark:bg-[radial-gradient(120%_130%_at_50%_0%,rgba(255,255,255,0.12),rgba(19,24,38,0.88))] dark:shadow-[0_8px_22px_-8px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.16)]",
                  collapsed ? "rounded-2xl" : "rounded-full"
                )}
              />
            ) : null}
            <Icon
              className={cn(
                "relative z-10 h-4 w-4 shrink-0 transition-transform",
                active && "scale-105 text-[#2563eb] dark:text-[#8db9f0]"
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
