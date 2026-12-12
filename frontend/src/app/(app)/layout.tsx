import { Suspense, type ReactNode } from "react";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { AppShell } from "@/components/layout/app-shell";
import { LoadingState } from "@/components/ui/state-views";

/**
 * Shared protected layout for all workspace pages (/dashboard, /documents, /chat, etc.).
 * Unauthenticated users ko /login par redirect karta hai.
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-screen max-w-md items-center justify-center p-4">
          <LoadingState label="Loading workspace..." rows={2} />
        </div>
      }
    >
      <ProtectedRoute>
        <AppShell>{children}</AppShell>
      </ProtectedRoute>
    </Suspense>
  );
}
