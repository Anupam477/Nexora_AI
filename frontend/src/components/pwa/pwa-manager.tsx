"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, WifiOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "nexora-pwa-install-dismissed";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getOnlineServerSnapshot() {
  return true;
}

/**
 * Registers the Nexora AI Service Worker, monitors online/offline state,
 * and offers a non-intrusive PWA install prompt when supported.
 */
export function PwaManager() {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );

  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // Silent fallback if browser blocks SW registration in private mode
        });
      } else {
        // Dev server chunks dynamically change; clear stale SW & caches in dev mode.
        navigator.serviceWorker
          .getRegistrations()
          .then((registrations) => {
            registrations.forEach((reg) => {
              void reg.unregister();
            });
          })
          .catch(() => {});
        if ("caches" in window) {
          caches
            .keys()
            .then((keys) => {
              keys.forEach((key) => {
                void caches.delete(key);
              });
            })
            .catch(() => {});
        }
      }
    }

    const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === "true";
    if (wasDismissed) {
      return;
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted" || choice.outcome === "dismissed") {
      setInstallPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    window.localStorage.setItem(DISMISS_KEY, "true");
  };

  return (
    <>
      {!isOnline ? (
        <div
          role="status"
          className="fixed top-0 right-0 left-0 z-50 flex items-center justify-center gap-2 border-b border-[var(--warm)] bg-[var(--warm)] px-4 py-2 text-xs font-semibold text-[var(--warm-foreground)] shadow-sm"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You are offline — some live AI & document features require connection.</span>
        </div>
      ) : null}

      {installPrompt && !dismissed ? (
        <div className="fixed right-4 bottom-20 z-40 max-w-xs rounded-2xl border border-[var(--primary)] bg-[var(--card)]/95 p-3.5 shadow-xl backdrop-blur-md md:bottom-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-[family-name:var(--font-jakarta)] text-xs font-bold text-[var(--foreground)]">
                Install Nexora AI App
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--muted-foreground)]">
                Quick launch & full-screen app experience on Desktop or Mobile.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--surface)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => void handleInstall()}
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
