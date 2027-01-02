"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  AlertOctagon,
  Clock,
  DollarSign,
  Radar as RadarIcon,
  RefreshCw,
  Scale,
  UserX,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
import type { MilestoneRecord, ProjectEventRecord, ProjectRecord } from "@/types/project";

interface RiskItem {
  key: string;
  label: string;
  score: number;
  level: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  explanation: string;
  icon: React.ElementType;
}

function getLevel(score: number): "LOW" | "MODERATE" | "HIGH" | "CRITICAL" {
  if (score >= 75) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "MODERATE";
  return "LOW";
}

export default function FailureRadarPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [selectedRisk, setSelectedRisk] = useState<RiskItem | null>(null);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const res = await supabase
      .from("projects")
      .select("id, title")
      .order("created_at", { ascending: false });
    if (res.error) console.error("[radar] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadProjectData = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const [evtsRes, msRes] = await Promise.all([
      supabase.from("project_events").select("*").eq("project_id", selectedProjectId),
      supabase.from("milestones").select("*").eq("project_id", selectedProjectId),
    ]);
    if (evtsRes.error) console.error("[radar] project_events query failed:", evtsRes.error);
    if (msRes.error) console.error("[radar] milestones query failed:", msRes.error);
    setDbStatus(classifyDbResults([evtsRes, msRes]));
    setEvents((evtsRes.data as ProjectEventRecord[]) || []);
    setMilestones((msRes.data as MilestoneRecord[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadProjectData();
  }, [loadProjectData]);

  const overdueCount = milestones.filter((m) => m.status === "Overdue").length;
  const revisionCount = events.filter((e) => e.event_type === "revision_requested").length;
  const scopeCount = events.filter((e) =>
    ["scope_changed", "requirement_added", "requirement_removed"].includes(e.event_type)
  ).length;
  const delayedPayCount = events.filter((e) => e.event_type === "payment_delayed").length;

  const abandonmentScore = Math.min(100, overdueCount * 25 + (events.length === 0 ? 15 : 0));
  const deadlineScore = Math.min(100, overdueCount * 30 + revisionCount * 10);
  const paymentScore = Math.min(100, delayedPayCount * 30);
  const disputeScore = Math.min(100, revisionCount * 15 + scopeCount * 15);

  const riskItems: RiskItem[] = [
    {
      key: "freelancer_abandonment",
      label: "Freelancer Abandonment",
      score: abandonmentScore,
      level: getLevel(abandonmentScore),
      explanation: `Provisional estimate — not a validated ML prediction. Based on ${overdueCount} overdue milestones and ${events.length} recorded events.`,
      icon: UserX,
    },
    {
      key: "deadline_failure",
      label: "Deadline Failure",
      score: deadlineScore,
      level: getLevel(deadlineScore),
      explanation: `Provisional estimate — not a validated ML prediction. Based on ${overdueCount} overdue milestones and ${revisionCount} revision requests.`,
      icon: Clock,
    },
    {
      key: "client_payment_delay",
      label: "Client Payment Delay",
      score: paymentScore,
      level: getLevel(paymentScore),
      explanation: `Provisional estimate — not a validated ML prediction. Based on ${delayedPayCount} recorded payment delay events.`,
      icon: DollarSign,
    },
    {
      key: "project_dispute",
      label: "Project Dispute",
      score: disputeScore,
      level: getLevel(disputeScore),
      explanation: `Provisional estimate — not a validated ML prediction. Based on ${scopeCount} scope changes and ${revisionCount} revision requests.`,
      icon: Scale,
    },
  ];

  const radarData = riskItems.map((r) => ({
    category: r.label,
    risk: r.score,
  }));

  const warnings = riskItems.filter((r) => r.score >= 25);

  return (
    <AppShell>
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Predictive Failure Radar"
        description="Four independent risk estimators powered by Project DNA, milestone velocity, and recorded events."
        badge="PROVISIONAL"
        actions={
          <Button size="sm" variant="secondary" onClick={loadProjectData}>
            <RefreshCw className="h-3.5 w-3.5" />
            Recalculate
          </Button>
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {/* Project Selector */}
      <Card className="p-4 mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <RadarIcon className="h-4 w-4 text-[#35D6F2]" />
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
        <span className="text-[11px] text-[#94A3B8]">
          Model Performance: <strong className="text-[#F1F5FC]">Not available</strong> (awaiting labelled outcomes)
        </span>
      </Card>

      {/* 4 Independent Risk Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {riskItems.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.key}
              onClick={() => setSelectedRisk(item)}
              className="p-5 cursor-pointer hover:border-[#35D6F2]/40 transition-colors"
            >
              <div className="flex items-start justify-between mb-3">
                <Icon className="h-4 w-4 text-[#35D6F2]" />
                <Badge
                  variant={
                    item.level === "LOW"
                      ? "healthy"
                      : item.level === "MODERATE"
                      ? "attention"
                      : "critical"
                  }
                >
                  {item.level}
                </Badge>
              </div>
              <p className="text-xs font-medium text-[#94A3B8]">{item.label}</p>
              <p className="mt-1 text-2xl font-bold text-[#F1F5FC]">
                {item.score}
                <span className="text-xs font-normal text-[#94A3B8]"> / 100</span>
              </p>
              <p className="mt-2 text-[11px] text-[#94A3B8]">
                Click for explanation & evidence
              </p>
            </Card>
          );
        })}
      </div>

      {/* Radar Chart + Early Warnings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Failure Radar Overview (Provisional)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(148,163,184,0.15)" />
                  <PolarAngleAxis
                    dataKey="category"
                    tick={{ fill: "#94A3B8", fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: "#94A3B8", fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0D1424",
                      borderColor: "rgba(255,255,255,0.1)",
                      fontSize: "12px",
                    }}
                  />
                  <Radar
                    name="Provisional Risk"
                    dataKey="risk"
                    stroke="#8875FF"
                    fill="#8875FF"
                    fillOpacity={0.35}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Early Warning Feed</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {warnings.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No elevated early warnings for the selected project.
              </p>
            ) : (
              warnings.map((w) => (
                <div
                  key={w.key}
                  className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F1F5FC] flex items-center gap-1.5">
                      <AlertOctagon className="h-3.5 w-3.5 text-amber-400" />
                      {w.label}
                    </span>
                    <Badge variant="attention">{w.level}</Badge>
                  </div>
                  <p className="text-[#94A3B8]">{w.explanation}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(selectedRisk)}
        onClose={() => setSelectedRisk(null)}
        title={selectedRisk?.label || "Risk Explanation"}
        description="Provisional Risk Explanation & Evidence"
      >
        {selectedRisk && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-[#111C30] p-3">
              <span className="text-[#94A3B8]">Provisional Score</span>
              <span className="font-mono font-bold text-[#35D6F2]">
                {selectedRisk.score} / 100 ({selectedRisk.level})
              </span>
            </div>
            <p className="text-[#94A3B8] leading-relaxed">
              {selectedRisk.explanation}
            </p>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setSelectedRisk(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
