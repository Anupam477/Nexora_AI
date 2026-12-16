"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { LoadingState } from "@/components/ui/state-views";

/**
 * Route guard for workspace pages (/dashboard, /documents, /chat, etc.).
 * Redirects unauthenticated users cleanly to /login?next=...
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const nextParam = encodeURIComponent(pathname || "/dashboard");
      router.replace(`/login?next=${nextParam}`);
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f8fafe] p-4 dark:bg-[#020307]">
        <div
          aria-hidden="true"
          className="studio-hero-grid pointer-events-none fixed inset-0"
        />
        <div className="relative z-10 w-full max-w-md space-y-5">
          <div className="flex justify-center">
            <NexoraLogo href="/" />
          </div>
          <LoadingState label="Verifying secure session..." rows={2} />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
