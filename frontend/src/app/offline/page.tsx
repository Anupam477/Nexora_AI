"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";

import { NexoraLogo } from "@/components/layout/nexora-logo";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Appropriate offline fallback screen served by the Service Worker when
 * network connectivity drops.
 */
export default function OfflinePage() {
  const [online, setOnline] = useState(false);

  useEffect(() => {
    const syncOnline = () => setOnline(navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <NexoraLogo href="/" />
        </div>

        <Card tinted>
          <CardContent className="flex flex-col items-center space-y-4 pt-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--warm)]/40 text-[var(--warm-foreground)] dark:text-[#ffd9cb]">
              {online ? (
                <Wifi className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <WifiOff className="h-7 w-7" />
              )}
            </div>

            <Badge variant={online ? "success" : "warm"} className="font-mono text-[10px]">
              {online ? "CONNECTION RESTORED" : "OFFLINE FALLBACK"}
            </Badge>

            <div className="space-y-2">
              <h1 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-[var(--foreground)]">
                {online ? "You Are Back Online!" : "Internet Connection Unavailable"}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
                {online
                  ? "Aapka internet connection wapas aa gaya hai. Workspace load karne ke liye Retry par click karein."
                  : "Nexora AI document search aur AI Chat ke liye active server connection zaroori hai. Security ke liye private data offline cache nahi kiya jaata."}
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 pt-2 sm:flex-row">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => window.location.reload()}
                className="flex-1"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Connection
              </Button>
              <Link
                href="/"
                className={buttonVariants({
                  variant: "outline",
                  size: "md",
                })}
              >
                Home
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
