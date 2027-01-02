"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, LogOut, Shield, User } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

export default function SettingsPage() {
  const router = useRouter();
  const { user, profile, supabaseReady, refreshProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setCountry(profile.country || "");
      setTimezone(profile.timezone || "");
    }
  }, [profile]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        country: country.trim() || null,
        timezone: timezone.trim() || null,
      })
      .eq("id", profile.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      await refreshProfile();
      setStatusMsg("Profile settings updated.");
    }
    setSaving(false);
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters.");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setErrorMsg(error.message);
    } else {
      setNewPassword("");
      setStatusMsg("Password updated successfully.");
    }
    setSaving(false);
  }

  async function handleLogout() {
    await signOut();
    router.push("/login");
  }

  return (
    <AppShell>
      <PageHeader
        title="Settings"
        description="Manage your profile, security, and active session."
        badge={profile?.role || "NOT SIGNED IN"}
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {statusMsg && (
        <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Settings */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#35D6F2]" />
                <CardTitle>Profile Settings</CardTitle>
              </div>
              {profile && <Badge variant="cyan">{profile.role}</Badge>}
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={!user}
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none disabled:opacity-50"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    disabled={!user}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Time Zone
                  </label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    disabled={!user}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>
              <Button type="submit" size="sm" disabled={saving || !user}>
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Save Profile"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password & Session */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#8875FF]" />
              <CardTitle>Security & Session</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <form onSubmit={handleUpdatePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  disabled={!user}
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none disabled:opacity-50"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={saving || !user}
              >
                Update Password
              </Button>
            </form>

            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#F1F5FC]">
                  Active Session
                </p>
                <p className="text-[11px] text-[#94A3B8]">
                  {user ? user.email : "No authenticated session"}
                </p>
              </div>
              {user && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleLogout}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
