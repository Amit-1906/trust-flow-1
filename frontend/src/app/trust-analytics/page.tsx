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
  CheckCircle2,
  FileCheck2,
  Scale,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import type { MilestoneRecord, ProjectEventRecord, ProjectRecord } from "@/types/project";

interface CorrectionRequestItem {
  id: string;
  project_id: string;
  correction_type: string;
  description: string;
  review_status: string;
  created_at: string;
}

function getProfileStatus(count: number): string {
  if (count < 3) return "BUILDING TRUST PROFILE";
  if (count < 8) return "LIMITED EVIDENCE";
  return "SUFFICIENT EVIDENCE";
}

export default function TrustAnalyticsPage() {
  const { profile, supabaseReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequestItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<"ALL" | "CLIENT" | "FREELANCER">("ALL");

  // Correction modal
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionType, setCorrectionType] = useState("INACCURATE_EVENT");
  const [correctionDesc, setCorrectionDesc] = useState("");
  const [correctionMsg, setCorrectionMsg] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const { data } = await supabase
      .from("projects")
      .select("id, title")
      .order("created_at", { ascending: false });
    const list = (data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadTrustData = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const [{ data: evts }, { data: ms }, { data: corr }] = await Promise.all([
      supabase
        .from("project_events")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("created_at", { ascending: false }),
      supabase.from("milestones").select("*").eq("project_id", selectedProjectId),
      supabase
        .from("trust_correction_requests")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("created_at", { ascending: false }),
    ]);
    setEvents((evts as ProjectEventRecord[]) || []);
    setMilestones((ms as MilestoneRecord[]) || []);
    setCorrections((corr as CorrectionRequestItem[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadTrustData();
  }, [loadTrustData]);

  const clientEvents = events.filter((e) => e.actor_role === "CLIENT");
  const freelancerEvents = events.filter((e) => e.actor_role === "FREELANCER");

  const clientStatus = getProfileStatus(clientEvents.length);
  const freelancerStatus = getProfileStatus(freelancerEvents.length);

  const approvedMs = milestones.filter((m) => m.status === "Approved").length;
  const submittedMs = events.filter((e) => e.event_type === "milestone_submitted").length;
  const approvedEvents = events.filter((e) => e.event_type === "milestone_approved").length;

  const clientCoverage = Math.min(100, Math.round((clientEvents.length / 8) * 100));
  const freelancerCoverage = Math.min(100, Math.round((freelancerEvents.length / 8) * 100));

  const collabHealth =
    events.length < 3
      ? "BUILDING"
      : clientEvents.length > 0 && freelancerEvents.length > 0
      ? "HEALTHY"
      : "ATTENTION_NEEDED";

  const radarData = [
    {
      dimension: "Delivery / Approval",
      client: clientEvents.length ? Math.min(100, 75 + approvedEvents * 8) : 0,
      freelancer: freelancerEvents.length
        ? Math.min(100, Math.round((approvedMs / Math.max(1, milestones.length)) * 100))
        : 0,
    },
    {
      dimension: "Communication",
      client: clientEvents.length ? Math.min(100, 70 + clientEvents.length * 5) : 0,
      freelancer: freelancerEvents.length ? Math.min(100, 70 + freelancerEvents.length * 5) : 0,
    },
    {
      dimension: "Agreement Clarity",
      client: clientEvents.length ? 85 : 0,
      freelancer: freelancerEvents.length ? 85 : 0,
    },
    {
      dimension: "Participation",
      client: clientEvents.length ? Math.min(100, 65 + clientEvents.length * 6) : 0,
      freelancer: freelancerEvents.length ? Math.min(100, 65 + freelancerEvents.length * 6) : 0,
    },
    {
      dimension: "Cooperation",
      client: approvedEvents > 0 ? 85 : 0,
      freelancer: submittedMs > 0 ? 85 : 0,
    },
  ];

  const filteredHistory = events.filter(
    (e) => roleFilter === "ALL" || e.actor_role === roleFilter
  );

  async function handleSubmitCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !selectedProjectId || !correctionDesc.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { error } = await supabase.from("trust_correction_requests").insert({
      requester_id: profile.id,
      project_id: selectedProjectId,
      correction_type: correctionType,
      description: correctionDesc.trim(),
      review_status: "SUBMITTED",
    });

    if (error) {
      setCorrectionMsg(`Could not submit correction: ${error.message}`);
    } else {
      setCorrectionMsg("Correction request submitted for independent review.");
      setCorrectionDesc("");
      setCorrectionOpen(false);
      await loadTrustData();
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="Dual Trust Analytics"
        description="Evidence-based two-sided accountability for both clients and freelancers — never a generic rating."
        badge="Fairness & Traceability"
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={!selectedProjectId || !profile}
            onClick={() => setCorrectionOpen(true)}
          >
            <Scale className="h-3.5 w-3.5" />
            Request Record Correction
          </Button>
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {correctionMsg && (
        <div className="mb-4 rounded-lg border border-[#35D6F2]/30 bg-[#35D6F2]/10 p-3 text-xs text-[#35D6F2]">
          {correctionMsg}
        </div>
      )}

      {/* Project & Role Filters */}
      <Card className="p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <TrendingUp className="h-4 w-4 text-[#35D6F2]" />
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

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "ALL" | "CLIENT" | "FREELANCER")}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            <option value="ALL">All Roles</option>
            <option value="CLIENT">CLIENT</option>
            <option value="FREELANCER">FREELANCER</option>
          </select>
        </div>
        <span className="text-[11px] text-[#94A3B8]">
          Operational evidence indicators only — unverified allegations are excluded.
        </span>
      </Card>

      {/* A. Trust Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Client Trust Profile"
          value={clientStatus}
          subtitle={`${clientCoverage}% evidence coverage (${clientEvents.length} events)`}
          icon={Users}
          tone="cyan"
        />
        <MetricCard
          title="Freelancer Trust Profile"
          value={freelancerStatus}
          subtitle={`${freelancerCoverage}% evidence coverage (${freelancerEvents.length} events)`}
          icon={UserCheck}
          tone="default"
        />
        <MetricCard
          title="Collaboration Health"
          value={collabHealth}
          subtitle="Project-level joint indicator"
          icon={ShieldCheck}
          tone={collabHealth === "HEALTHY" ? "healthy" : "attention"}
        />
        <MetricCard
          title="Correction Requests"
          value={corrections.length}
          subtitle="Fairness & review queue"
          icon={Scale}
          tone="default"
        />
      </div>

      {/* B. Trust Fingerprint & C. Two-Sided Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Dual Trust Fingerprint (Client vs. Freelancer)</CardTitle>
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
                  <Radar
                    name="Client"
                    dataKey="client"
                    stroke="#35D6F2"
                    fill="#35D6F2"
                    fillOpacity={0.25}
                  />
                  <Radar
                    name="Freelancer"
                    dataKey="freelancer"
                    stroke="#8875FF"
                    fill="#8875FF"
                    fillOpacity={0.25}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Side-by-Side Accountability & Insights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5">
              <p className="font-semibold text-[#F1F5FC]">
                Submission vs. Approval Activity
              </p>
              <p className="mt-1 text-[#94A3B8]">
                Freelancer recorded <strong className="text-[#F1F5FC]">{submittedMs}</strong> milestone submission(s); Client recorded{" "}
                <strong className="text-[#F1F5FC]">{approvedEvents}</strong> approval(s).
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5">
              <p className="font-semibold text-[#F1F5FC]">
                Role-Specific Dimension Fairness
              </p>
              <p className="mt-1 text-[#94A3B8]">
                Payment Record Reliability applies only to recorded Client payment obligations; Delivery Reliability and Evidence Completeness apply to Freelancer deliverables.
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5">
              <p className="font-semibold text-[#F1F5FC]">
                Neutral Trust Insight
              </p>
              <p className="mt-1 text-[#94A3B8]">
                {events.length === 0
                  ? "Insufficient recorded events to generate project trust insights."
                  : `${events.length} authorized project events recorded across both roles.`}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* D. Trust History & Fairness Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Chronological Trust Evidence History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {filteredHistory.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No recorded trust evidence events for the selected project.
              </p>
            ) : (
              filteredHistory.slice(0, 10).map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0D1424] p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#35D6F2]" />
                    <div>
                      <p className="font-mono font-medium text-[#F1F5FC]">
                        {evt.event_type}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Role: {evt.actor_role}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    {new Date(evt.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fairness & Correction Center</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {corrections.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No correction requests submitted for this project. Use &ldquo;Request Record Correction&rdquo; if an event or interpretation requires review.
              </p>
            ) : (
              corrections.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#F1F5FC]">
                      {c.correction_type}
                    </span>
                    <Badge variant={c.review_status === "ACCEPTED" ? "healthy" : "cyan"}>
                      {c.review_status}
                    </Badge>
                  </div>
                  <p className="text-[#94A3B8]">{c.description}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Correction Request Modal */}
      <Modal
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        title="Submit Trust Record Correction"
        description="Original audit history is preserved; accepted corrections are logged in Project Black Box."
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Correction Type
            </label>
            <select
              value={correctionType}
              onChange={(e) => setCorrectionType(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
            >
              <option value="INACCURATE_EVENT">Inaccurate Event</option>
              <option value="RECORD_CORRECTION">Record Correction</option>
              <option value="DISPUTED_INTERPRETATION">Disputed Interpretation</option>
              <option value="INDICATOR_REVIEW">Indicator Review</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Explanation & Supporting Context
            </label>
            <textarea
              required
              rows={3}
              value={correctionDesc}
              onChange={(e) => setCorrectionDesc(e.target.value)}
              placeholder="Explain what record is inaccurate and provide supporting context..."
              className="w-full rounded-lg border border-white/10 bg-[#111C30] p-3 text-xs text-[#F1F5FC]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCorrectionOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Submit for Review
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
