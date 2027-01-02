"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  LifeBuoy,
  ShieldAlert,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
import type { MilestoneRecord, ProjectEventRecord, ProjectRecord } from "@/types/project";

export default function ProjectRescueCenterPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [handoverGenerated, setHandoverGenerated] = useState(false);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const res = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });
    if (res.error) console.error("[rescue] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadProjectState = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const [msRes, evtsRes] = await Promise.all([
      supabase.from("milestones").select("*").eq("project_id", selectedProjectId),
      supabase.from("project_events").select("*").eq("project_id", selectedProjectId),
    ]);
    if (msRes.error) console.error("[rescue] milestones query failed:", msRes.error);
    if (evtsRes.error) console.error("[rescue] project_events query failed:", evtsRes.error);
    setDbStatus(classifyDbResults([msRes, evtsRes]));
    setMilestones((msRes.data as MilestoneRecord[]) || []);
    setEvents((evtsRes.data as ProjectEventRecord[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadProjectState();
  }, [loadProjectState]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const completedMs = milestones.filter((m) => m.status === "Approved");
  const inProgressMs = milestones.filter((m) =>
    ["In Progress", "Submitted", "Under Review", "Revision Requested"].includes(m.status)
  );
  const pendingMs = milestones.filter((m) =>
    ["Not Started", "Overdue"].includes(m.status)
  );

  const hasData = milestones.length > 0 || events.length > 0;
  const readinessScore = hasData
    ? Math.round(
        ((milestones.length > 0 ? 100 : 0) +
          Math.min(100, events.length * 15) +
          (selectedProject?.scope?.objectives ? 100 : 40)) /
          3
      )
    : null;

  function handleExportHandover() {
    if (!selectedProject) return;
    const pkg = {
      project_id: selectedProject.id,
      project_name: selectedProject.title,
      generated_at: new Date().toISOString(),
      notice: "System-generated handover package. Secret values are never included.",
      readiness_score: readinessScore ?? "Insufficient data",
      completed_milestones: completedMs.map((m) => m.title),
      in_progress_milestones: inProgressMs.map((m) => m.title),
      pending_milestones: pendingMs.map((m) => m.title),
      environment_variable_names: [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "DATABASE_URL",
      ],
    };
    const blob = new Blob([JSON.stringify(pkg, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trustflow-handover-${selectedProject.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Project Rescue Center"
        description="Reconstruct project state, inventory deliverables, and generate secure handover packages."
        badge="Continuity & Handover"
        actions={
          <Button
            size="sm"
            onClick={() => setHandoverGenerated(true)}
            disabled={!selectedProject}
          >
            <FileText className="h-3.5 w-3.5" />
            Generate Handover Package
          </Button>
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {/* Project Selector */}
      <Card className="p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-4 w-4 text-[#35D6F2]" />
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            {projects.length === 0 && <option value="">No authorized projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <Badge variant="cyan">Secrets Excluded by Default</Badge>
      </Card>

      {/* State Map Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Rescue Readiness"
          value={readinessScore !== null ? `${readinessScore}%` : "Insufficient data"}
          subtitle="Documentation & traceability"
          icon={LifeBuoy}
          tone="cyan"
        />
        <MetricCard
          title="Completed Work"
          value={completedMs.length}
          subtitle="Approved milestones"
          icon={CheckCircle2}
          tone="healthy"
        />
        <MetricCard
          title="Work In Progress"
          value={inProgressMs.length}
          subtitle="Active or under review"
          icon={Clock}
          tone="attention"
        />
        <MetricCard
          title="Pending / Overdue"
          value={pendingMs.length}
          subtitle="Remaining deliverables"
          icon={ShieldAlert}
          tone="critical"
        />
      </div>

      {/* Handover Preview */}
      {handoverGenerated && selectedProject && (
        <Card className="border-[#35D6F2]/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Generated Handover Package: {selectedProject.title}</CardTitle>
            <Button size="sm" variant="secondary" onClick={handleExportHandover}>
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-[#94A3B8]">
            <p>
              <strong className="text-[#F1F5FC]">Completed Milestones:</strong>{" "}
              {completedMs.map((m) => m.title).join(", ") || "None"}
            </p>
            <p>
              <strong className="text-[#F1F5FC]">In Progress:</strong>{" "}
              {inProgressMs.map((m) => m.title).join(", ") || "None"}
            </p>
            <p>
              <strong className="text-[#F1F5FC]">Pending:</strong>{" "}
              {pendingMs.map((m) => m.title).join(", ") || "None"}
            </p>
            <p>
              <strong className="text-[#F1F5FC]">Environment Variables (Names Only):</strong>{" "}
              NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, DATABASE_URL
            </p>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}
