"use client";

import { Moon, Sun } from "lucide-react";

import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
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
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={cn(className)}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--warm)]" />
      ) : (
        <Moon className="h-4 w-4 text-[var(--primary-deep)]" />
      )}
    </Button>
  );
}
