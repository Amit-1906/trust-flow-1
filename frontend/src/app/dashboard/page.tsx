"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { RiskTrendChart } from "@/components/dashboard/risk-trend-chart";
import { ActivityTimeline } from "@/components/dashboard/activity-timeline";
import { ProjectHealthTable } from "@/components/dashboard/project-health-table";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import {
  classifyDbResults,
  type DbStatus,
} from "@/lib/supabase/query-status";
import { Button } from "@/components/ui/button";
import {
  DEMO_METRICS,
  DEMO_PROJECTS,
  DEMO_RISK_TREND,
  DEMO_TIMELINE,
} from "@/data/demo-data";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  MessageSquare,
} from "lucide-react";
import type { ActivityEvent, ProjectSummary, RiskTrendPoint } from "@/types/trustflow";

interface ProjectRow {
  id: string;
  title: string;
  status: string;
  budget: string | number;
  currency: string;
  client_id: string;
  expected_end_date: string;
  created_at: string;
}

interface MilestoneRow {
  id: string;
  project_id: string;
  title: string;
  status: string;
  amount: string | number;
  deadline: string;
}

interface EventRow {
  id: string;
  project_id: string;
  event_type: string;
  metadata: Record<string, unknown>;
  created_at: string;
  project?: { title: string }[] | null;
}

interface PredictionRow {
  id: string;
  project_id: string;
  risk_category: string;
  risk_score: number;
  risk_level: string;
  created_at: string;
}

interface MemberRow {
  id: string;
  project_id: string;
  user_id: string;
}

interface LiveWorkspaceData {
  metrics: {
    totalActiveProjects: number;
    healthyProjects: number;
    attentionProjects: number;
    criticalAlerts: number;
    avgMilestoneProgress: number;
  };
  summaries: ProjectSummary[];
  trend: RiskTrendPoint[];
  timeline: ActivityEvent[];
  clientMetrics: {
    projectsCreated: number;
    projectsActive: number;
    awaitingApproval: number;
    upcomingDeadlines: number;
  } | null;
  freelancerMetrics: {
    assignedProjects: number;
    activeMilestones: number;
    pendingSubmissions: number;
    avgFeedback: string;
  } | null;
}

const ZERO_METRICS = {
  totalActiveProjects: 0,
  healthyProjects: 0,
  attentionProjects: 0,
  criticalAlerts: 0,
  avgMilestoneProgress: 0,
};

function mapRiskLevel(riskLevel: string | undefined): ProjectSummary["riskLevel"] {
  switch (riskLevel) {
    case "MODERATE":
      return "attention";
    case "HIGH":
    case "CRITICAL":
      return "critical";
    default:
      return "healthy";
  }
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(diff / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function humanizeEventType(eventType: string): string {
  return eventType
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default function DashboardPage() {
  const { profile, user, supabaseReady } = useAuth();
  const role = profile?.role;
  const publicMode = isPublicTestMode();

  const [live, setLive] = useState<LiveWorkspaceData | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");

  useEffect(() => {
    if (!supabaseReady) return;
    let cancelled = false;

    async function loadLiveWorkspace() {
      const supabase = createClient();
      if (!supabase) return;

      setLiveLoading(true);
      const [projRes, msRes, evtRes, predRes, memberRes] = await Promise.all([
        supabase
          .from("projects")
          .select("id, title, status, budget, currency, client_id, expected_end_date, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("milestones")
          .select("id, project_id, title, status, amount, deadline"),
        supabase
          .from("project_events")
          .select("id, project_id, event_type, metadata, created_at, project:projects(title)")
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("project_risk_predictions")
          .select("id, project_id, risk_category, risk_score, risk_level, created_at")
          .order("created_at", { ascending: false }),
        profile
          ? supabase.from("project_members").select("id, project_id, user_id")
          : Promise.resolve({ data: null, error: null } as {
              data: MemberRow[] | null;
              error: null;
            }),
      ]);

      if (cancelled) return;

      const projects = (projRes.data as ProjectRow[]) || [];
      const milestones = (msRes.data as MilestoneRow[]) || [];
      const events = (evtRes.data as EventRow[]) || [];
      const predictions = (predRes.data as PredictionRow[]) || [];
      const members = (memberRes.data as MemberRow[]) || [];

      // Classify query failures so the UI can distinguish a genuinely empty
      // database from missing migrations (PGRST205) and RLS denial (42501).
      const queryResults = [projRes, msRes, evtRes, predRes, memberRes];
      const status = classifyDbResults(queryResults);
      if (!cancelled) setDbStatus(status);
      if (status !== "ok") {
        for (const r of queryResults) {
          if (r?.error) console.error("[dashboard] Supabase query error:", r.error);
        }
      }

      // Latest risk prediction per project (predictions arrive newest-first).
      const latestPrediction = new Map<string, PredictionRow>();
      for (const pred of predictions) {
        if (!latestPrediction.has(pred.project_id)) {
          latestPrediction.set(pred.project_id, pred);
        }
      }

      const milestonesByProject = new Map<string, MilestoneRow[]>();
      for (const ms of milestones) {
        const list = milestonesByProject.get(ms.project_id) || [];
        list.push(ms);
        milestonesByProject.set(ms.project_id, list);
      }

      const latestEventByProject = new Map<string, EventRow>();
      for (const evt of events) {
        if (!latestEventByProject.has(evt.project_id)) {
          latestEventByProject.set(evt.project_id, evt);
        }
      }

      const activeStatuses = ["Draft", "Active", "Paused"];
      const activeProjects = projects.filter((p) => activeStatuses.includes(p.status));

      let healthy = 0;
      let attention = 0;
      let critical = 0;
      const summaries: ProjectSummary[] = projects.map((p) => {
        const pred = latestPrediction.get(p.id);
        const riskLevel = mapRiskLevel(pred?.risk_level);
        if (riskLevel === "healthy") healthy += 1;
        else if (riskLevel === "attention") attention += 1;
        else critical += 1;

        const msList = milestonesByProject.get(p.id) || [];
        const approved = msList.filter((m) => m.status === "Approved").length;
        const milestoneProgress =
          msList.length > 0 ? Math.round((approved / msList.length) * 100) : 0;
        const lastEvt = latestEventByProject.get(p.id);

        return {
          id: p.id,
          name: p.title,
          // Profile rows are protected by RLS; anonymous visitors see placeholders.
          client: "—",
          freelancer: "—",
          riskLevel,
          dnaStabilityScore: pred ? Math.round(100 - pred.risk_score) : 100,
          milestoneProgress,
          dueDate: p.expected_end_date || "—",
          budgetUsd: Number(p.budget) || 0,
          lastActivity: lastEvt ? relativeTime(lastEvt.created_at) : "no events yet",
          deviationSignal: pred && ["HIGH", "CRITICAL"].includes(pred.risk_level)
            ? `${humanizeEventType(pred.risk_category)} risk signal at score ${Math.round(pred.risk_score)}`
            : undefined,
        };
      });

      const totalProgress = summaries.reduce((sum, s) => sum + s.milestoneProgress, 0);
      const avgMilestoneProgress =
        summaries.length > 0 ? Math.round(totalProgress / summaries.length) : 0;

      // 7-day stability trend derived from real risk predictions.
      const byDay = new Map<string, { stabilitySum: number; count: number }>();
      for (const pred of predictions) {
        const day = pred.created_at.slice(0, 10);
        const entry = byDay.get(day) || { stabilitySum: 0, count: 0 };
        entry.stabilitySum += 100 - pred.risk_score;
        entry.count += 1;
        byDay.set(day, entry);
      }
      const trend: RiskTrendPoint[] = Array.from(byDay.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-7)
        .map(([day, { stabilitySum, count }]) => {
          const stability = Math.round(stabilitySum / count);
          return {
            day: day.slice(5),
            stability,
            deviation: Math.max(0, 100 - stability),
          };
        })
        .map((point, _idx, arr) => {
          // Baseline: rolling average of the observed stability values.
          const baseline =
            arr.length > 0
              ? Math.round(arr.reduce((s, x) => s + x.stability, 0) / arr.length)
              : point.stability;
          return { ...point, baseline };
        });

      const timeline: ActivityEvent[] = events.slice(0, 8).map((evt) => {
        const lower = evt.event_type.toLowerCase();
        let type: ActivityEvent["type"] = "dna_shift";
        let severity: ActivityEvent["severity"] = "attention";
        if (lower.includes("payment") || lower.includes("invoice") || lower.includes("escrow")) {
          type = "payment";
          severity = lower.includes("overdue") || lower.includes("delay") ? "critical" : "healthy";
        } else if (lower.includes("milestone")) {
          type = "milestone";
          severity = lower.includes("approved") || lower.includes("verified") ? "healthy" : "attention";
        } else if (lower.includes("recovery")) {
          type = "recovery";
        } else if (
          lower.includes("risk") ||
          lower.includes("alert") ||
          lower.includes("warning") ||
          lower.includes("overdue") ||
          lower.includes("fail")
        ) {
          type = "alert";
          severity = "critical";
        }
        const metadataDesc =
          typeof evt.metadata?.description === "string"
            ? evt.metadata.description
            : typeof evt.metadata?.note === "string"
            ? evt.metadata.note
            : "";
        return {
          id: evt.id,
          projectId: evt.project_id,
          projectName: evt.project?.[0]?.title || "Project",
          type,
          title: humanizeEventType(evt.event_type),
          description: metadataDesc || `Event recorded: ${evt.event_type}`,
          timestamp: relativeTime(evt.created_at),
          severity,
        };
      });

      // Role-specific real metrics (only when signed in).
      let clientMetrics: LiveWorkspaceData["clientMetrics"] = null;
      let freelancerMetrics: LiveWorkspaceData["freelancerMetrics"] = null;
      if (profile) {
        if (role === "CLIENT") {
          const owned = projects.filter((p) => p.client_id === profile.id);
          const ownedIds = new Set(owned.map((p) => p.id));
          const ownedMs = milestones.filter((m) => ownedIds.has(m.project_id));
          const soon = new Date();
          soon.setDate(soon.getDate() + 14);
          clientMetrics = {
            projectsCreated: owned.length,
            projectsActive: owned.filter((p) => activeStatuses.includes(p.status)).length,
            awaitingApproval: ownedMs.filter((m) => m.status === "Submitted" || m.status === "Under Review").length,
            upcomingDeadlines: ownedMs.filter((m) => {
              const d = new Date(m.deadline);
              return d >= new Date() && d <= soon && m.status !== "Approved";
            }).length,
          };
        }
        if (role === "FREELANCER") {
          const assignedIds = new Set(
            members.filter((m) => m.user_id === profile.id).map((m) => m.project_id)
          );
          const assignedMs = milestones.filter((m) => assignedIds.has(m.project_id));
          freelancerMetrics = {
            assignedProjects: assignedIds.size,
            activeMilestones: assignedMs.filter(
              (m) => m.status !== "Approved" && m.status !== "Not Started"
            ).length,
            pendingSubmissions: assignedMs.filter(
              (m) => m.status === "Submitted" || m.status === "Under Review"
            ).length,
            avgFeedback: "—",
          };
        }
      }

      setLive({
        metrics: {
          totalActiveProjects: activeProjects.length,
          healthyProjects: healthy,
          attentionProjects: attention,
          criticalAlerts: critical,
          avgMilestoneProgress,
        },
        summaries,
        trend,
        timeline,
        clientMetrics,
        freelancerMetrics,
      });
      setLiveLoading(false);
    }

    loadLiveWorkspace();
    return () => {
      cancelled = true;
    };
  }, [supabaseReady, profile, role]);

  const isClient = role === "CLIENT";
  const isFreelancer = role === "FREELANCER";
  const useLive = supabaseReady && live !== null;
  const metrics = useLive ? live!.metrics : DEMO_METRICS;
  const summaries = useLive ? live!.summaries : DEMO_PROJECTS;
  const trend = useLive ? live!.trend : DEMO_RISK_TREND;
  const timeline = useLive ? live!.timeline : DEMO_TIMELINE;
  const dataBadge = useLive
    ? user
      ? "Live Database"
      : "Live Data · Public Test Mode"
    : "Simulated Demo Data";

  const headerTitle = isClient
    ? "Client Intelligence Workspace"
    : isFreelancer
    ? "Freelancer Delivery Workspace"
    : "Intelligence Command Center";

  const headerDesc = isClient
    ? "Monitor created projects, milestone approvals, and behavioral risk signals."
    : isFreelancer
    ? "Track assigned projects, active milestones, pending submissions, and client feedback."
    : "Real-time overview of project reliability, behavioral stability, and early-warning signals.";

  return (
    <AppShell>
      <PageHeader
        title={headerTitle}
        description={headerDesc}
        badge={role ? `${role} WORKSPACE` : dataBadge}
        actions={
          !user ? (
            <Link href="/login">
              <Button size="sm" variant="secondary">
                Sign In
              </Button>
            </Link>
          ) : profile && !profile.onboarding_completed ? (
            <Link href="/onboarding">
              <Button size="sm">Complete Onboarding</Button>
            </Link>
          ) : undefined
        }
      />

      {supabaseReady && liveLoading && (
        <div className="mb-6 rounded-lg border border-white/[0.06] bg-[#0B1424] p-4 text-sm text-[#94A3B8]">
          Loading live workspace data…
        </div>
      )}

      {supabaseReady && !liveLoading && live && live.summaries.length === 0 && dbStatus === "migrations_missing" && (
        <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <strong className="font-medium">Database migrations have not been applied yet.</strong>{" "}
          Supabase is reachable, but the workspace queries return PGRST205 (“could not
          find the table”) — the SQL migrations (001–013) have never been executed on
          this project, so the tables do not exist. Nothing is simulated to fill the
          gap. Apply{" "}
          <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-xs">
            supabase/APPLY_ALL_MIGRATIONS.sql
          </code>{" "}
          in the Supabase Dashboard → SQL Editor, then reload this page.
        </div>
      )}

      {supabaseReady && !liveLoading && live && live.summaries.length === 0 && dbStatus === "access_restricted" && (
        <div className="mb-6 rounded-lg border border-[#8875FF]/30 bg-[#8875FF]/10 p-4 text-sm text-[#C4B5FD]">
          <strong className="font-medium">Row Level Security restricted the workspace queries.</strong>{" "}
          The database connection works, but the current role (anonymous in public test
          mode, or a signed-in account without project membership) is not allowed to
          read these rows. Sign in with an account that owns or is a member of a
          project to see them.
        </div>
      )}

      {supabaseReady && !liveLoading && live && live.summaries.length === 0 && dbStatus === "error" && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          <strong className="font-medium">The live database returned an unexpected error.</strong>{" "}
          The workspace does not fall back to simulated data. Reload the page and check
          the browser console for the exact Supabase error code.
        </div>
      )}

      {supabaseReady && !liveLoading && live && live.summaries.length === 0 && dbStatus === "ok" && (
        <div className="mb-6 rounded-lg border border-[#35D6F2]/30 bg-[#0D1424] p-4 text-sm text-[#94A3B8]">
          <strong className="text-[#F1F5FC]">
            Connected to the live database — and it is genuinely empty.
          </strong>{" "}
          Every metric on this page is a real zero queried from Supabase; no
          demonstration records are shown. {""}
          {user
            ? "Create your first project from the Projects module to start tracking delivery."
            : "You are browsing in public test mode (anonymous read-only access). Sign in to create the first project."}
        </div>
      )}

      {/* Role-Personalized Top Metrics */}
      {isClient ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <MetricCard
            title="Projects Created"
            value={useLive ? live!.clientMetrics!.projectsCreated : DEMO_METRICS.totalActiveProjects}
            subtitle="Total client engagements"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Active Projects"
            value={useLive ? live!.clientMetrics!.projectsActive : DEMO_METRICS.healthyProjects}
            subtitle="Currently in delivery"
            icon={CheckCircle2}
            tone="healthy"
          />
          <MetricCard
            title="Milestones Awaiting Approval"
            value={useLive ? live!.clientMetrics!.awaitingApproval : 3}
            subtitle="Pending your review"
            icon={ClipboardCheck}
            tone="attention"
          />
          <MetricCard
            title="Upcoming Deadlines"
            value={useLive ? live!.clientMetrics!.upcomingDeadlines : 4}
            subtitle="Next 14 days"
            icon={CalendarClock}
            tone="critical"
          />
        </div>
      ) : isFreelancer ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <MetricCard
            title="Assigned Projects"
            value={useLive ? live!.freelancerMetrics!.assignedProjects : 5}
            subtitle="Active contracts"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Active Milestones"
            value={useLive ? live!.freelancerMetrics!.activeMilestones : 8}
            subtitle="In progress"
            icon={Activity}
            tone="healthy"
          />
          <MetricCard
            title="Pending Submissions"
            value={useLive ? live!.freelancerMetrics!.pendingSubmissions : 2}
            subtitle="Awaiting evidence upload"
            icon={AlertTriangle}
            tone="attention"
          />
          <MetricCard
            title="Client Feedback"
            value={useLive ? live!.freelancerMetrics!.avgFeedback : "4.9 / 5"}
            subtitle="Recent milestone reviews"
            icon={MessageSquare}
            tone="default"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
          <MetricCard
            title="Total Active Projects"
            value={metrics.totalActiveProjects}
            subtitle="Monitored in workspace"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Healthy Projects"
            value={metrics.healthyProjects}
            subtitle="Within DNA baseline"
            icon={CheckCircle2}
            tone="healthy"
          />
          <MetricCard
            title="Requiring Attention"
            value={metrics.attentionProjects}
            subtitle="Minor cadence drift"
            icon={AlertTriangle}
            tone="attention"
          />
          <MetricCard
            title="Critical Risk Alerts"
            value={metrics.criticalAlerts}
            subtitle="Immediate review advised"
            icon={AlertOctagon}
            tone="critical"
          />
          <MetricCard
            title="Avg Milestone Progress"
            value={`${metrics.avgMilestoneProgress}%`}
            subtitle="Across active contracts"
            icon={Activity}
            tone="default"
          />
        </div>
      )}

      {/* Charts + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2">
          <RiskTrendChart
            data={trend}
            badge={useLive ? "Live Data" : "Demo Data"}
            description={
              useLive
                ? "Stability index derived from live risk predictions (last 7 active days)"
                : "7-day simulated behavioral stability index across active projects"
            }
          />
        </div>
        <div>
          <ActivityTimeline
            events={timeline}
            badge={useLive ? "Live Data" : "Simulated"}
            description={
              useLive
                ? "Recent project events from the live database"
                : "Recent simulated DNA & milestone events"
            }
          />
        </div>
      </div>

      {/* Project Health Table */}
      <ProjectHealthTable
        projects={summaries}
        badge={useLive ? "Live Data" : "Demo Data"}
        description={
          useLive
            ? "Project DNA stability and milestone progress from the live database"
            : "Simulated Project DNA stability and milestone progress"
        }
      />
    </AppShell>
  );
}
