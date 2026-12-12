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
import { ApiError, updateUserProfile } from "@/lib/api";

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
      setSaveErr("Full name kam se kam 2 characters ka hona chahiye.");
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
      setSaveErr(
        err instanceof ApiError ? err.message : "Profile update fail hui."
      );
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
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Account Profile & Preferences</CardTitle>
              <CardDescription>
                Aapki active Nexora AI account details aur role permissions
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
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                  <User className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                  Display Name
                </span>
                <p className="mt-1.5 text-sm font-semibold text-[var(--foreground)]">
                  {user.full_name}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                  <Mail className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                  Email Address
                </span>
                <p className="mt-1.5 truncate text-sm font-semibold text-[var(--foreground)]">
                  {user.email}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/45 p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--muted-foreground)]">
                  <Shield className="h-3.5 w-3.5 text-[var(--primary-deep)]" />
                  Workspace Role
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge
                    variant={user.role === "admin" ? "warm" : "primary"}
                    className="font-mono text-xs uppercase"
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
            Airy Light aur Midnight Dark mode switch karein ya Phase 2 UI Design Kit
            explore karein.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant={theme === "light" ? "primary" : "outline"}
            onClick={() => setTheme("light")}
          >
            <Sun className="h-4 w-4" />
            Light Mode (Lavender Mist)
          </Button>
          <Button
            type="button"
            variant={theme === "dark" ? "primary" : "outline"}
            onClick={() => setTheme("dark")}
          >
            <Moon className="h-4 w-4" />
            Dark Mode (Midnight Slate)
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

      <Card tinted>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-[var(--primary-deep)]" />
            <CardTitle>Installable Mobile & Desktop App (PWA)</CardTitle>
          </div>
          <CardDescription>
            Nexora AI ko Android, iPhone, aur Desktop par standalone app ki tarah install
            karein.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs text-[var(--muted-foreground)] sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="font-semibold text-[var(--foreground)]">Desktop (Chrome / Edge)</p>
            <p className="mt-1">
              Address bar mein Install icon par click karein ya neeche popup se Install App
              dabaye.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="font-semibold text-[var(--foreground)]">Android (Chrome)</p>
            <p className="mt-1">
              Browser menu (⋮) kholkar &ldquo;Install app&rdquo; ya &ldquo;Add to Home
              screen&rdquo; select karein.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
            <p className="font-semibold text-[var(--foreground)]">iPhone / iPad (Safari)</p>
            <p className="mt-1">
              Safari Share button tap karke &ldquo;Add to Home Screen&rdquo; select karein.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
