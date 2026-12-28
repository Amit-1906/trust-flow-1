"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

interface NotificationRow {
  id: string;
  category: string;
  title: string;
  message: string;
  severity: "INFO" | "ATTENTION" | "CRITICAL";
  is_read: boolean;
  created_at: string;
}

export default function NotificationsPage() {
  const { profile, supabaseReady } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const loadNotifications = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !profile) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false });
    setItems((data as NotificationRow[]) || []);
  }, [profile]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markAsRead(id: string) {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    await loadNotifications();
  }

  const filtered = items.filter(
    (n) => categoryFilter === "ALL" || n.category === categoryFilter
  );

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        description="Persistent project updates, milestone submissions, risk alerts, and recovery approvals."
        badge={`${items.filter((i) => !i.is_read).length} Unread`}
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      <Card className="p-4 mb-6 flex items-center gap-3">
        <Bell className="h-4 w-4 text-[#35D6F2]" />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
        >
          <option value="ALL">All Categories</option>
          <option value="project_updates">Project Updates</option>
          <option value="milestone_submissions">Milestone Submissions</option>
          <option value="approval_requests">Approval Requests</option>
          <option value="deadline_warnings">Deadline Warnings</option>
          <option value="dna_anomalies">DNA Anomalies</option>
          <option value="risk_predictions">Risk Predictions</option>
          <option value="recovery_recommendations">Recovery Recommendations</option>
          <option value="financial_reminders">Financial Reminders</option>
          <option value="trust_corrections">Trust Corrections</option>
          <option value="rescue_updates">Rescue Updates</option>
        </select>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notification Feed</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No persistent notifications yet. Real project updates, approvals, and risk alerts will appear here.
            </p>
          ) : (
            filtered.map((n) => (
              <div
                key={n.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0D1424] p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#F1F5FC]">{n.title}</span>
                    <Badge
                      variant={
                        n.severity === "CRITICAL"
                          ? "critical"
                          : n.severity === "ATTENTION"
                          ? "attention"
                          : "cyan"
                      }
                    >
                      {n.category}
                    </Badge>
                  </div>
                  <p className="text-[#94A3B8] mt-1">{n.message}</p>
                </div>
                {!n.is_read && (
                  <Button size="sm" variant="secondary" onClick={() => markAsRead(n.id)}>
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark Read
                  </Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
