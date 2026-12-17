"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  LogOut,
  Mail,
  Moon,
  Palette,
  Save,
  Shield,
  Smartphone,
  Sun,
  User,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { useTheme } from "@/components/theme-provider";
import { getEventOrigin } from "@/lib/ink-theme-transition";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/input";
import { updateUserProfile } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, logout, refreshUser } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setSaveErr("Full name must be at least 2 characters.");
      setSaveMsg(null);
      return;
    }

    setSaving(true);
    setSaveErr(null);
    setSaveMsg(null);
    try {
      await updateUserProfile(cleaned);
      await refreshUser();
      setSaveMsg("Profile name successfully updated!");
    } catch (err) {
      setSaveErr(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="space-y-6">
      {user ? (
        <Card withGrid>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Account Profile & Preferences</CardTitle>
              <CardDescription>
                Your active Nexora AI account details and role permissions
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={loggingOut}
              onClick={() => void handleLogout()}
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                  <User className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                  Display Name
                </span>
                <p className="mt-1.5 font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                  {user.full_name}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                  <Mail className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                  Email Address
                </span>
                <p className="mt-1.5 truncate font-[family-name:var(--font-outfit)] text-sm font-bold text-[var(--foreground)] dark:text-white">
                  {user.email}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)]/80 bg-white/75 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-space)] font-semibold tracking-wider text-[10.5px] font-medium text-[var(--muted-foreground)] uppercase">
                  <Shield className="h-3.5 w-3.5 text-[#2563eb] dark:text-[#8db9f0]" />
                  Workspace Role
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge
                    variant={user.role === "admin" ? "warm" : "primary"}
                    className="font-[family-name:var(--font-space)] font-semibold tracking-wider text-xs uppercase"
                  >
                    {user.role}
                  </Badge>
                  <Badge variant="success" className="text-xs">
                    {user.is_active ? "Active" : "Disabled"}
                  </Badge>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="max-w-md space-y-3 border-t border-[var(--border)] pt-5"
            >
              <FormField id="profile-name" label="Edit Display Name" error={saveErr ?? undefined}>
                <div className="flex gap-2">
                  <Input
                    id="profile-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your display name"
                    hasError={Boolean(saveErr)}
                  />
                  <Button type="submit" variant="primary" size="md" isLoading={saving}>
                    <Save className="h-4 w-4" />
                    Save
                  </Button>
                </div>
              </FormField>

              {saveMsg ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {saveMsg}
                </p>
              ) : null}
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Appearance & UI Reference</CardTitle>
          <CardDescription>
            Switch between Airy Light and Midnight Dark mode, or explore the UI Design Kit.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant={theme === "light" ? "primary" : "outline"}
            onClick={(event) => setTheme("light", getEventOrigin(event))}
          >
            <Sun className="h-4 w-4" />
            Light Studio
          </Button>
          <Button
            type="button"
            variant={theme === "dark" ? "primary" : "outline"}
            onClick={(event) => setTheme("dark", getEventOrigin(event))}
          >
            <Moon className="h-4 w-4" />
            Dark Studio
          </Button>
          <Link
            href="/ui-kit"
            className={buttonVariants({ variant: "secondary", size: "md" })}
          >
            <Palette className="h-4 w-4" />
            Open UI Design Kit
          </Link>
        </CardContent>
      </Card>

      <Card tinted withGrid>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[#2563eb] dark:text-[#8db9f0]" />
            <CardTitle>Installable Mobile & Desktop App (PWA)</CardTitle>
          </div>
          <CardDescription>
            Install Nexora AI as a standalone app on Android, iPhone, and Desktop.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs text-[var(--muted-foreground)] sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)]/80 bg-white/85 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <p className="font-[family-name:var(--font-outfit)] font-bold text-[var(--foreground)] dark:text-white">Desktop (Chrome / Edge)</p>
            <p className="mt-1">
              Click the Install icon in the browser address bar or choose Install App in the
              prompt below.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)]/80 bg-white/85 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <p className="font-[family-name:var(--font-outfit)] font-bold text-[var(--foreground)] dark:text-white">Android (Chrome)</p>
            <p className="mt-1">
              Open the browser menu (⋮) and select &ldquo;Install app&rdquo; or &ldquo;Add
              to Home screen&rdquo;.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)]/80 bg-white/85 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
            <p className="font-[family-name:var(--font-outfit)] font-bold text-[var(--foreground)] dark:text-white">iPhone / iPad (Safari)</p>
            <p className="mt-1">
              Tap the Safari Share button and choose &ldquo;Add to Home Screen&rdquo;.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
