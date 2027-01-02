"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileSearch, Hash, Link as LinkIcon } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
import type { MilestoneSubmissionRecord, ProjectRecord } from "@/types/project";

interface EvidenceFileRow {
  id: string;
  file_name: string;
  file_hash: string;
  mime_type: string;
  created_at: string;
}

export default function EvidenceIntelligencePage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [submissions, setSubmissions] = useState<MilestoneSubmissionRecord[]>([]);
  const [evidenceFiles, setEvidenceFiles] = useState<EvidenceFileRow[]>([]);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const res = await supabase
      .from("projects")
      .select("id, title")
      .order("created_at", { ascending: false });
    if (res.error) console.error("[evidence] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadEvidence = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;

    const [msRes, filesRes] = await Promise.all([
      supabase.from("milestones").select("id").eq("project_id", selectedProjectId),
      supabase
        .from("project_evidence_files")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("created_at", { ascending: false }),
    ]);

    if (msRes.error) console.error("[evidence] milestones query failed:", msRes.error);
    if (filesRes.error) console.error("[evidence] project_evidence_files query failed:", filesRes.error);
    setDbStatus(classifyDbResults([msRes, filesRes]));
    setEvidenceFiles((filesRes.data as EvidenceFileRow[]) || []);
    const msIds = (msRes.data || []).map((m: { id: string }) => m.id);
    if (msIds.length > 0) {
      const subsRes = await supabase
        .from("milestone_submissions")
        .select("*")
        .in("milestone_id", msIds)
        .order("submitted_at", { ascending: false });
      if (subsRes.error) console.error("[evidence] milestone_submissions query failed:", subsRes.error);
      setDbStatus((prev) => (prev === "ok" ? classifyDbResults([subsRes]) : prev));
      setSubmissions((subsRes.data as MilestoneSubmissionRecord[]) || []);
    } else {
      setSubmissions([]);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadEvidence();
  }, [loadEvidence]);

  return (
    <AppShell>
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Evidence Intelligence"
        description="Objective verification of milestone submissions, deliverable artifacts, and SHA-256 file hashes."
        badge="Audit-Ready"
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      <Card className="p-4 mb-6 flex items-center gap-3">
        <FileSearch className="h-4 w-4 text-[#35D6F2]" />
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
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <MetricCard
          title="Milestone Submissions"
          value={submissions.length}
          subtitle="Recorded deliverable handoffs"
          icon={FileSearch}
          tone="cyan"
        />
        <MetricCard
          title="Approved Submissions"
          value={submissions.filter((s) => s.status === "Approved").length}
          subtitle="Verified by client"
          icon={CheckCircle2}
          tone="healthy"
        />
        <MetricCard
          title="Hashed Evidence Files"
          value={evidenceFiles.length}
          subtitle="SHA-256 integrity records"
          icon={Hash}
          tone="default"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Deliverable Submissions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {submissions.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No milestone submissions recorded yet.</p>
            ) : (
              submissions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#F1F5FC]">{s.description}</span>
                    <Badge variant={s.status === "Approved" ? "healthy" : "cyan"}>
                      {s.status}
                    </Badge>
                  </div>
                  {s.evidence_urls.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[#35D6F2]">
                      <LinkIcon className="h-3 w-3" />
                      <span className="truncate">{s.evidence_urls.join(", ")}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>SHA-256 Evidence Vault</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {evidenceFiles.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No hashed evidence files stored for this project.</p>
            ) : (
              evidenceFiles.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs"
                >
                  <p className="font-semibold text-[#F1F5FC]">{f.file_name}</p>
                  <p className="font-mono text-[10px] text-[#35D6F2] mt-1 break-all">
                    SHA-256: {f.file_hash}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
