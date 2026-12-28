"use client";

import React from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { RiskTrendChart } from "@/components/dashboard/risk-trend-chart";
import { ActivityTimeline } from "@/components/dashboard/activity-timeline";
import { ProjectHealthTable } from "@/components/dashboard/project-health-table";
import { useAuth } from "@/components/auth/auth-provider";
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

export default function DashboardPage() {
  const { profile, user } = useAuth();
  const role = profile?.role;

  const isClient = role === "CLIENT";
  const isFreelancer = role === "FREELANCER";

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
        badge={role ? `${role} WORKSPACE` : "Simulated Demo Data"}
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

      {/* Role-Personalized Top Metrics */}
      {isClient ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <MetricCard
            title="Projects Created"
            value={DEMO_METRICS.totalActiveProjects}
            subtitle="Total client engagements"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Active Projects"
            value={DEMO_METRICS.healthyProjects}
            subtitle="Currently in delivery"
            icon={CheckCircle2}
            tone="healthy"
          />
          <MetricCard
            title="Milestones Awaiting Approval"
            value={3}
            subtitle="Pending your review"
            icon={ClipboardCheck}
            tone="attention"
          />
          <MetricCard
            title="Upcoming Deadlines"
            value={4}
            subtitle="Next 14 days"
            icon={CalendarClock}
            tone="critical"
          />
        </div>
      ) : isFreelancer ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <MetricCard
            title="Assigned Projects"
            value={5}
            subtitle="Active contracts"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Active Milestones"
            value={8}
            subtitle="In progress"
            icon={Activity}
            tone="healthy"
          />
          <MetricCard
            title="Pending Submissions"
            value={2}
            subtitle="Awaiting evidence upload"
            icon={AlertTriangle}
            tone="attention"
          />
          <MetricCard
            title="Client Feedback"
            value="4.9 / 5"
            subtitle="Recent milestone reviews"
            icon={MessageSquare}
            tone="default"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mb-6">
          <MetricCard
            title="Total Active Projects"
            value={DEMO_METRICS.totalActiveProjects}
            subtitle="Monitored in workspace"
            icon={FolderKanban}
            tone="cyan"
          />
          <MetricCard
            title="Healthy Projects"
            value={DEMO_METRICS.healthyProjects}
            subtitle="Within DNA baseline"
            icon={CheckCircle2}
            tone="healthy"
          />
          <MetricCard
            title="Requiring Attention"
            value={DEMO_METRICS.attentionProjects}
            subtitle="Minor cadence drift"
            icon={AlertTriangle}
            tone="attention"
          />
          <MetricCard
            title="Critical Risk Alerts"
            value={DEMO_METRICS.criticalAlerts}
            subtitle="Immediate review advised"
            icon={AlertOctagon}
            tone="critical"
          />
          <MetricCard
            title="Avg Milestone Progress"
            value={`${DEMO_METRICS.avgMilestoneProgress}%`}
            subtitle="Across active contracts"
            icon={Activity}
            tone="default"
          />
        </div>
      )}

      {/* Charts + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2">
          <RiskTrendChart data={DEMO_RISK_TREND} />
        </div>
        <div>
          <ActivityTimeline events={DEMO_TIMELINE} />
        </div>
      </div>

      {/* Project Health Table */}
      <ProjectHealthTable projects={DEMO_PROJECTS} />
    </AppShell>
  );
}
