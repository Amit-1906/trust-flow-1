"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Calendar, Filter, Layers, UserCheck, Users } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { computeBehavioralMetricsFromEvents } from "@/lib/projects/service";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
import type { ProjectEventRecord, ProjectRecord } from "@/types/project";

export default function ProjectEventIntelligencePage() {
  const { profile, supabaseReady } = useAuth();
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");

  const [projectFilter, setProjectFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [todayStr, setTodayStr] = useState("");

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
  }, []);

  const loadIntelligence = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const [evtRes, projRes] = await Promise.all([
      supabase
        .from("project_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("projects").select("id, title"),
    ]);
    setDbStatus(classifyDbResults([evtRes, projRes]));
    if (evtRes.error) console.error("[events] project_events query failed:", evtRes.error);
    if (projRes.error) console.error("[events] projects query failed:", projRes.error);

    setEvents((evtRes.data as ProjectEventRecord[]) || []);
    setProjects((projRes.data as ProjectRecord[]) || []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadIntelligence();
  }, [loadIntelligence]);

  const filteredEvents = events.filter((e) => {
    if (projectFilter !== "ALL" && e.project_id !== projectFilter) return false;
    if (roleFilter !== "ALL" && e.actor_role !== roleFilter) return false;
    if (categoryFilter === "milestone" && !e.event_type.startsWith("milestone_"))
      return false;
    if (categoryFilter === "project" && !e.event_type.startsWith("project_"))
      return false;
    if (
      categoryFilter === "collaboration" &&
      !e.event_type.startsWith("invitation_")
    )
      return false;
    return true;
  });

  const metrics = computeBehavioralMetricsFromEvents(filteredEvents, todayStr);

  return (
    <AppShell>
      <PageHeader
        title="Project Event Intelligence"
        description="Structured UTC event telemetry and behavioral feature extraction foundation for Project DNA."
        badge="Part 4 Event Engine"
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      <DbStatusNotice status={dbStatus} />

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
        <MetricCard
          title="Total Recorded Events"
          value={metrics.total}
          subtitle="Authorized project actions"
          icon={Activity}
          tone="cyan"
        />
        <MetricCard
          title="Events Today (UTC)"
          value={metrics.eventsToday}
          subtitle="Captured in current day"
          icon={Calendar}
          tone="healthy"
        />
        <MetricCard
          title="Client Activity"
          value={metrics.clientEvents}
          subtitle="Client-initiated events"
          icon={Users}
          tone="default"
        />
        <MetricCard
          title="Freelancer Activity"
          value={metrics.freelancerEvents}
          subtitle="Freelancer-initiated events"
          icon={UserCheck}
          tone="default"
        />
        <MetricCard
          title="Milestone Events"
          value={metrics.milestoneEvents}
          subtitle="Deliverable & review actions"
          icon={Layers}
          tone="attention"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#94A3B8]">
            <Filter className="h-3.5 w-3.5 text-[#35D6F2]" />
            Filters:
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Roles</option>
            <option value="CLIENT">CLIENT</option>
            <option value="FREELANCER">FREELANCER</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Event Categories</option>
            <option value="project">Project Events</option>
            <option value="milestone">Milestone Events</option>
            <option value="collaboration">Collaboration Events</option>
          </select>
        </div>
      </Card>

      {/* Chronological Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Chronological Behavioral Event Stream</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#94A3B8]">Loading event stream...</p>
          ) : filteredEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              No recorded project events match the current filters. Perform
              project or milestone actions to generate structured events.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant={evt.actor_role === "CLIENT" ? "cyan" : "purple"}>
                      {evt.actor_role}
                    </Badge>
                    <div>
                      <p className="font-mono font-semibold text-[#F1F5FC]">
                        {evt.event_type}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Project ID: {evt.project_id}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {new Date(evt.created_at).toUTCString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
