"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Cpu, Play, RotateCcw, ShieldAlert } from "lucide-react";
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

const SCENARIOS = [
  { id: "deadline_extended", label: "Deadline Extended (+Days)", defaultParam: 7, unit: "days" },
  { id: "scope_increased", label: "Scope Increased (+%)", defaultParam: 20, unit: "%" },
  { id: "client_approval_delayed", label: "Client Approval Delayed", defaultParam: 5, unit: "days" },
  { id: "freelancer_activity_reduced", label: "Freelancer Activity Reduced", defaultParam: 50, unit: "%" },
  { id: "additional_milestone", label: "Additional Milestone Introduced ($)", defaultParam: 1500, unit: "USD" },
  { id: "dependency_blocked", label: "Dependency Blocked", defaultParam: 1, unit: "blocker" },
  { id: "payment_delayed", label: "Payment Obligation Delayed", defaultParam: 7, unit: "days" },
];

export default function DigitalTwinPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);

  const [scenario, setScenario] = useState("scope_increased");
  const [paramValue, setParamValue] = useState("20");
  const [simResult, setSimResult] = useState<{
    baselineDeadlineRisk: number;
    simulatedDeadlineRisk: number;
    baselineDisputeRisk: number;
    simulatedDisputeRisk: number;
    budgetDelta: number;
    timelineDeltaDays: number;
    recommendation: string;
  } | null>(null);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const res = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });
    if (res.error) console.error("[digital-twin] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadProjectTwin = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const [msRes, evtsRes] = await Promise.all([
      supabase.from("milestones").select("*").eq("project_id", selectedProjectId),
      supabase.from("project_events").select("*").eq("project_id", selectedProjectId),
    ]);
    if (msRes.error) console.error("[digital-twin] milestones query failed:", msRes.error);
    if (evtsRes.error) console.error("[digital-twin] project_events query failed:", evtsRes.error);
    setDbStatus(classifyDbResults([msRes, evtsRes]));
    setMilestones((msRes.data as MilestoneRecord[]) || []);
    setEvents((evtsRes.data as ProjectEventRecord[]) || []);
    setSimResult(null);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadProjectTwin();
  }, [loadProjectTwin]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  function runSimulation() {
    if (!selectedProject) return;
    const val = parseFloat(paramValue) || 0;
    const overdue = milestones.filter((m) => m.status === "Overdue").length;
    const revisions = events.filter((e) => e.event_type === "revision_requested").length;
    const scopes = events.filter((e) =>
      ["scope_changed", "requirement_added"].includes(e.event_type)
    ).length;

    const baseDeadline = Math.min(100, overdue * 30 + revisions * 10);
    const baseDispute = Math.min(100, revisions * 15 + scopes * 15);

    let simDeadline = baseDeadline;
    let simDispute = baseDispute;
    let budgetDelta = 0;
    let timelineDeltaDays = 0;
    let recommendation = "Monitor project cadence.";

    if (scenario === "deadline_extended") {
      timelineDeltaDays = Math.round(val);
      recommendation = `Shift milestone deadlines by +${timelineDeltaDays} days and record an updated agreement version.`;
    } else if (scenario === "scope_increased") {
      budgetDelta = Math.round(Number(selectedProject.budget) * (val / 100) * 100) / 100;
      simDispute = Math.min(100, baseDispute + 30);
      recommendation = `Issue a formal scope addendum (+${val}%) before starting additional deliverables.`;
    } else if (scenario === "client_approval_delayed") {
      simDeadline = Math.min(100, baseDeadline + 10);
      simDispute = Math.min(100, baseDispute + 15);
      recommendation = "Send a structured approval reminder to prevent downstream milestone delays.";
    } else if (scenario === "freelancer_activity_reduced") {
      simDeadline = Math.min(100, baseDeadline + 30);
      recommendation = "Trigger an Autonomous Recovery status check-in.";
    } else if (scenario === "additional_milestone") {
      budgetDelta = val;
      recommendation = "Verify budget ceiling before adding the new milestone.";
    } else if (scenario === "dependency_blocked") {
      simDeadline = Math.min(100, baseDeadline + 30);
      simDispute = Math.min(100, baseDispute + 15);
      recommendation = "Re-sequence dependent milestones to unblock parallel work.";
    } else if (scenario === "payment_delayed") {
      simDispute = Math.min(100, baseDispute + 20);
      recommendation = "Review upcoming payment obligation in Financial Protection.";
    }

    setSimResult({
      baselineDeadlineRisk: baseDeadline,
      simulatedDeadlineRisk: simDeadline,
      baselineDisputeRisk: baseDispute,
      simulatedDisputeRisk: simDispute,
      budgetDelta,
      timelineDeltaDays,
      recommendation,
    });
  }

  return (
    <AppShell>
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Digital Twin & What-If Simulator"
        description="Live structural replica of project milestones, dependencies, and What-If risk simulations."
        badge="SIMULATION ONLY"
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {/* Project Selector */}
      <Card className="p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Cpu className="h-4 w-4 text-[#35D6F2]" />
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
        <Badge variant="purple">Simulations Never Alter Real Project Data</Badge>
      </Card>

      {/* Current Live State */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Milestones Modeled"
          value={milestones.length}
          subtitle="Live structural nodes"
          icon={Cpu}
          tone="cyan"
        />
        <MetricCard
          title="Approved Milestones"
          value={milestones.filter((m) => m.status === "Approved").length}
          subtitle="Completed dependencies"
          icon={Cpu}
          tone="healthy"
        />
        <MetricCard
          title="Recorded Events"
          value={events.length}
          subtitle="Behavioral context"
          icon={Cpu}
          tone="default"
        />
        <MetricCard
          title="Agreed Budget"
          value={
            selectedProject
              ? `${Number(selectedProject.budget).toLocaleString()} ${selectedProject.currency}`
              : "—"
          }
          subtitle="Baseline ceiling"
          icon={Cpu}
          tone="default"
        />
      </div>

      {/* What-If Simulator Controls + Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Configure What-If Scenario</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">
                Scenario
              </label>
              <select
                value={scenario}
                onChange={(e) => {
                  const next = e.target.value;
                  setScenario(next);
                  const found = SCENARIOS.find((s) => s.id === next);
                  if (found) setParamValue(String(found.defaultParam));
                }}
                className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
              >
                {SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">
                Scenario Magnitude ({SCENARIOS.find((s) => s.id === scenario)?.unit})
              </label>
              <input
                type="number"
                value={paramValue}
                onChange={(e) => setParamValue(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={runSimulation} disabled={!selectedProject}>
                <Play className="h-3.5 w-3.5" />
                Run Simulation
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setSimResult(null)}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Simulated Impact Analysis</CardTitle>
            <Badge variant="cyan">Provisional Simulation</Badge>
          </CardHeader>
          <CardContent>
            {!simResult ? (
              <p className="text-xs text-[#94A3B8]">
                Select a project and run a What-If scenario to compare baseline vs. simulated risk without modifying real project records.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#0D1424] p-3 border border-white/[0.08]">
                    <p className="text-[#94A3B8]">Deadline Risk</p>
                    <p className="mt-1 font-mono font-bold text-[#F1F5FC]">
                      {simResult.baselineDeadlineRisk} →{" "}
                      <span className="text-[#35D6F2]">
                        {simResult.simulatedDeadlineRisk}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0D1424] p-3 border border-white/[0.08]">
                    <p className="text-[#94A3B8]">Dispute Risk</p>
                    <p className="mt-1 font-mono font-bold text-[#F1F5FC]">
                      {simResult.baselineDisputeRisk} →{" "}
                      <span className="text-[#8875FF]">
                        {simResult.simulatedDisputeRisk}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="rounded-lg bg-[#0D1424] p-3 border border-white/[0.08]">
                  <p className="text-[#94A3B8]">Estimated Deltas</p>
                  <p className="mt-1 text-[#F1F5FC]">
                    Timeline: +{simResult.timelineDeltaDays} days · Budget: +
                    {simResult.budgetDelta.toLocaleString()} {selectedProject?.currency}
                  </p>
                </div>
                <div className="rounded-lg border border-[#35D6F2]/30 bg-[#35D6F2]/10 p-3 text-[#35D6F2] flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{simResult.recommendation}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
