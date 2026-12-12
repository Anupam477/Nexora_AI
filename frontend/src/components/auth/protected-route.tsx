"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useAuth } from "@/components/auth/auth-provider";
import { NexoraLogo } from "@/components/layout/nexora-logo";
import { LoadingState } from "@/components/ui/state-views";

/**
 * Route guard for workspace pages (/dashboard, /documents, /chat, etc.).
 * Unauthenticated users ko cleanly /login?next=... par redirect karta hai.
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
        <div className="w-full max-w-md space-y-5">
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
