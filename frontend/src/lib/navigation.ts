import {
  Activity,
  BarChart3,
  FileText,
  History,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  section: "workspace" | "system";
  phaseLabel: string;
  description: string;
  adminOnly?: boolean;
}

/**
 * All Nexora AI workspace navigation routes defined in one place
 * so Sidebar, Navbar Command Search, and Mobile Drawer stay in sync.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    section: "workspace",
    phaseLabel: "Overview",
    description: "Document statistics, recent activity & quick actions",
  },
  {
    title: "Documents",
    href: "/documents",
    icon: FileText,
    section: "workspace",
    phaseLabel: "PDF · DOCX · XLSX",
    description: "Upload & manage PDF, DOCX, and Excel files",
  },
  {
    title: "AI Chat",
    href: "/chat",
    icon: MessageSquare,
    section: "workspace",
    phaseLabel: "RAG Chat",
    description: "Ask questions across documents with source citations",
  },
  {
    title: "Chat History",
    href: "/history",
    icon: History,
    section: "workspace",
    phaseLabel: "Threads",
    description: "Browse and resume previous RAG conversations",
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: BarChart3,
    section: "workspace",
    phaseLabel: "Metrics",
    description: "Usage metrics, accuracy & retrieval performance",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    section: "system",
    phaseLabel: "Preferences",
    description: "Profile, PWA install & workspace appearance",
  },
  {
    title: "Admin Panel",
    href: "/admin",
    icon: ShieldCheck,
    section: "system",
    phaseLabel: "RBAC",
    description: "Manage users, roles & document-level permissions",
    adminOnly: true,
  },
  {
    title: "System Health",
    href: "/status",
    icon: Activity,
    section: "system",
    phaseLabel: "Diagnostics",
    description: "Live FastAPI & PostgreSQL + pgvector diagnostics",
  },
];

export function getNavItemByPath(pathname: string): NavItem | undefined {
  if (pathname === "/ui-kit") {
    return {
      title: "UI Design Kit",
      href: "/ui-kit",
      icon: Activity,
      section: "system",
      phaseLabel: "Design System",
      description: "Color tokens, typography & reusable component studio",
    };
  }
  return NAV_ITEMS.find((item) =>
    item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
}
