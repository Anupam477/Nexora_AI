import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Helper to safely merge and conditionally combine Tailwind CSS classes.
 * (Standard utility function for shadcn/ui-style components)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
