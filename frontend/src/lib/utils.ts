import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Tailwind classes ko safely merge aur conditional combine karne ke liye helper.
 * (shadcn/ui components ke liye standard utility function)
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
