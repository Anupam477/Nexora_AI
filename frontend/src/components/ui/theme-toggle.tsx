"use client";

import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { getEventOrigin } from "@/lib/ink-theme-transition";
import { cn } from "@/lib/utils";

/** Accessible toggle button for switching between Light and Dark themes */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={(event) => toggleTheme(getEventOrigin(event))}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={cn(
        "group relative overflow-hidden transition-colors hover:border-primary/60",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--warm)] transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--primary-deep)] transition-transform duration-300 group-hover:-rotate-12" />
      )}
    </Button>
  );
}
