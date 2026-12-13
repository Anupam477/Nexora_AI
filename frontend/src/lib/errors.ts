import { ApiError } from "@/lib/api";

/** Extract a safe user-facing error message from an unknown thrown value. */
export function getErrorMessage(
  err: unknown,
  fallback: string,
  includeGenericError = false
): string {
  if (err instanceof ApiError) {
    return err.message;
  }
  if (includeGenericError && err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
