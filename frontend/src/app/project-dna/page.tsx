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
  Activity,
  AlertTriangle,
  Dna,
  RefreshCw,
  ShieldCheck,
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
import type { ProjectEventRecord, ProjectRecord } from "@/types/project";

interface DnaAnomaly {
  id: string;
  dimension: string;
  affected_role: string;
  severity: "INFORMATIONAL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  explanation: string;
  detected_at: string;
}

export default function ProjectDnaPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [dimensionFilter, setDimensionFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<"both" | "baseline" | "observed">("both");
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setLoading(false);
      return;
    }
    const res = await supabase
      .from("projects")
      .select("id, title")
      .order("created_at", { ascending: false });
    if (res.error) console.error("[dna] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
    setLoading(false);
  }, [profile, selectedProjectId]);

  const loadProjectEvents = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const evtRes = await supabase
      .from("project_events")
      .select("*")
      .eq("project_id", selectedProjectId)
      .order("created_at", { ascending: true });
    if (evtRes.error) console.error("[dna] project_events query failed:", evtRes.error);
    setDbStatus(classifyDbResults([evtRes]));
    setEvents((evtRes.data as ProjectEventRecord[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadProjectEvents();
  }, [loadProjectEvents]);

  const eventsAnalyzed = events.length;
  const hasBaseline = eventsAnalyzed >= 5;
  const coveragePct = Math.min(100, Math.round((eventsAnalyzed / 20) * 100));

  const scopeCount = events.filter((e) =>
    ["scope_changed", "requirement_added", "requirement_removed", "deliverable_modified"].includes(
      e.event_type
    )
  ).length;
  const revisionCount = events.filter(
    (e) => e.event_type === "revision_requested"
  ).length;

  const commObserved = Math.max(40, 94 - (revisionCount * 5));
  const deliveryObserved = Math.max(35, 95 - revisionCount * 15);
  const scopeObserved = Math.max(35, 95 - scopeCount * 15);
  const collabObserved = Math.round((commObserved + deliveryObserved) / 2);
  const finObserved = 92;

  const radarData = [
    { dimension: "Communication", baseline: 90, observed: commObserved },
    { dimension: "Delivery", baseline: 90, observed: deliveryObserved },
    { dimension: "Collaboration", baseline: 90, observed: collabObserved },
    { dimension: "Scope Stability", baseline: 90, observed: scopeObserved },
    { dimension: "Financial Behavior", baseline: 90, observed: finObserved },
  ].filter((d) => dimensionFilter === "ALL" || d.dimension === dimensionFilter);

  const anomalies: DnaAnomaly[] = [];
  if (hasBaseline && scopeCount >= 2) {
    anomalies.push({
      id: "anom-scope",
      dimension: "Scope Stability",
      affected_role: "CLIENT",
      severity: scopeCount >= 3 ? "HIGH" : "MEDIUM",
      explanation: `${scopeCount} scope or requirement modifications recorded relative to the initial project baseline.`,
      detected_at: events[events.length - 1]?.created_at || "",
    });
  }
  if (hasBaseline && revisionCount >= 2) {
    anomalies.push({
      id: "anom-delivery",
      dimension: "Delivery",
      affected_role: "SHARED",
      severity: "MEDIUM",
      explanation: `${revisionCount} revision requests recorded, indicating alignment drift on milestone deliverables.`,
      detected_at: events[events.length - 1]?.created_at || "",
    });
  }

  const filteredAnomalies = anomalies.filter((a) => {
    if (dimensionFilter !== "ALL" && a.dimension !== dimensionFilter) return false;
    if (roleFilter !== "ALL" && a.affected_role !== roleFilter) return false;
    if (severityFilter !== "ALL" && a.severity !== severityFilter) return false;
    return true;
  });

  return (
    <AppShell>
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Project DNA"
        description="Project-specific behavioral fingerprint engine that learns normal patterns and detects deviations."
        badge={hasBaseline ? "Active Baseline" : "Building Project DNA"}
        actions={
          <Button size="sm" variant="secondary" onClick={loadProjectEvents}>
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

      {/* Interactive Filters */}
      <Card className="p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            {projects.length === 0 && <option value="">No projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={dimensionFilter}
            onChange={(e) => setDimensionFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Dimensions</option>
            <option value="Communication">Communication</option>
            <option value="Delivery">Delivery</option>
            <option value="Collaboration">Collaboration</option>
            <option value="Scope Stability">Scope Stability</option>
            <option value="Financial Behavior">Financial Behavior</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Roles</option>
            <option value="CLIENT">CLIENT</option>
            <option value="FREELANCER">FREELANCER</option>
            <option value="SHARED">SHARED</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Severities</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>

          <select
            value={viewMode}
            onChange={(e) =>
              setViewMode(e.target.value as "both" | "baseline" | "observed")
            }
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="both">Baseline vs Observed</option>
            <option value="baseline">Baseline Only</option>
            <option value="observed">Observed Only</option>
          </select>
        </div>
      </Card>

      {/* DNA Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="DNA Status"
          value={hasBaseline ? "Active Baseline" : "Building DNA"}
          subtitle="Project-specific model"
          icon={Dna}
          tone="cyan"
        />
        <MetricCard
          title="Events Analyzed"
          value={eventsAnalyzed}
          subtitle="Minimum 5 required"
          icon={Activity}
          tone="default"
        />
        <MetricCard
          title="Baseline Coverage"
          value={`${coveragePct}%`}
          subtitle="Behavioral data sufficiency"
          icon={ShieldCheck}
          tone={hasBaseline ? "healthy" : "attention"}
        />
        <MetricCard
          title="Detected Deviations"
          value={filteredAnomalies.length}
          subtitle="Signals for investigation"
          icon={AlertTriangle}
          tone={filteredAnomalies.length > 0 ? "attention" : "healthy"}
        />
      </div>

      {loading ? (
        <p className="text-xs text-[#94A3B8]">Loading Project DNA...</p>
      ) : !hasBaseline ? (
        <Card className="p-8 text-center">
          <Dna className="h-8 w-8 text-[#35D6F2] mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-[#F1F5FC]">
            Building Project DNA
          </h3>
          <p className="mt-1.5 text-xs text-[#94A3B8] max-w-md mx-auto">
            Analyzed {eventsAnalyzed} of 5 minimum project events. Continue
            creating milestones, submitting deliverables, and recording updates
            to establish an accurate project-specific baseline.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Radar Fingerprint */}
          <Card>
            <CardHeader>
              <CardTitle>Behavioral Fingerprint (Baseline vs. Observed)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="rgba(148,163,184,0.15)" />
                    <PolarAngleAxis
                      dataKey="dimension"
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
                    {(viewMode === "both" || viewMode === "baseline") && (
                      <Radar
                        name="Expected Baseline"
                        dataKey="baseline"
                        stroke="#8875FF"
                        fill="#8875FF"
                        fillOpacity={0.2}
                      />
                    )}
                    {(viewMode === "both" || viewMode === "observed") && (
                      <Radar
                        name="Observed Behavior"
                        dataKey="observed"
                        stroke="#35D6F2"
                        fill="#35D6F2"
                        fillOpacity={0.3}
                      />
                    )}
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Anomaly Timeline & Insights */}
          <Card>
            <CardHeader>
              <CardTitle>Anomaly Timeline & Insights</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredAnomalies.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  No behavioral deviations detected for the selected filters.
                </p>
              ) : (
                filteredAnomalies.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#F1F5FC]">
                        {a.dimension}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{a.affected_role}</Badge>
                        <Badge
                          variant={
                            a.severity === "HIGH" || a.severity === "CRITICAL"
                              ? "critical"
                              : "attention"
                          }
                        >
                          {a.severity}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-[#94A3B8]">{a.explanation}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
