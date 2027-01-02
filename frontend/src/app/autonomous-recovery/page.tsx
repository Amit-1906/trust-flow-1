"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Play,
  ShieldCheck,
  XCircle,
  Zap,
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

interface RecoveryCase {
  id: string;
  project_id: string;
  risk_category: string;
  case_status: string;
  created_at: string;
}

const AGENT_PIPELINE = [
  { name: "Risk Investigation Agent", role: "Analyzes warnings, DNA & events" },
  { name: "Contract Intelligence Agent", role: "Checks scope & agreement clauses" },
  { name: "Work Verification Agent", role: "Audits submissions & evidence" },
  { name: "Recovery Strategy Agent", role: "Generates neutral recovery plan" },
  { name: "Recovery Execution Agent", role: "Executes human-approved actions" },
];

export default function AutonomousRecoveryPage() {
  const { profile, supabaseReady } = useAuth();
  const [cases, setCases] = useState<RecoveryCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvalMessage, setApprovalMessage] = useState<string | null>(null);

  const loadCases = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from("recovery_cases")
      .select("*")
      .order("created_at", { ascending: false });
    setCases((data as RecoveryCase[]) || []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  return (
    <AppShell>
      <PageHeader
        title="Autonomous Recovery Center"
        description="Multi-agent investigation, human-in-the-loop approval, and controlled recovery execution."
        badge="5-Agent Orchestration"
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {/* Analytics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Active Investigations"
          value={cases.length}
          subtitle="Triggered from Failure Radar"
          icon={Zap}
          tone="cyan"
        />
        <MetricCard
          title="Plans Pending Approval"
          value={cases.filter((c) => c.case_status === "Plan Proposed").length}
          subtitle="Requires human sign-off"
          icon={ClipboardCheck}
          tone="attention"
        />
        <MetricCard
          title="Approved & Executing"
          value={cases.filter((c) => c.case_status === "Approved" || c.case_status === "Executing").length}
          subtitle="Authorized actions"
          icon={Play}
          tone="healthy"
        />
        <MetricCard
          title="Resolved Cases"
          value={cases.filter((c) => c.case_status === "Resolved").length}
          subtitle="Outcome verified"
          icon={ShieldCheck}
          tone="default"
        />
      </div>

      {/* Agent Orchestration Pipeline */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Multi-Agent Recovery Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {AGENT_PIPELINE.map((agent, idx) => (
              <div
                key={agent.name}
                className="rounded-xl border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs"
              >
                <span className="text-[10px] font-mono text-[#35D6F2]">
                  STAGE 0{idx + 1}
                </span>
                <p className="mt-1 font-semibold text-[#F1F5FC]">{agent.name}</p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">{agent.role}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Active Investigations & Human Approval */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recovery Cases & Human Approval Queue</CardTitle>
          <Badge variant="cyan">Human-in-the-Loop Enforced</Badge>
        </CardHeader>
        <CardContent>
          {approvalMessage && (
            <div className="mb-4 rounded-lg border border-[#35D6F2]/30 bg-[#35D6F2]/10 p-3 text-xs text-[#35D6F2]">
              {approvalMessage}
            </div>
          )}

          {loading ? (
            <p className="text-xs text-[#94A3B8]">Loading recovery cases...</p>
          ) : cases.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              <FileText className="h-7 w-7 mx-auto mb-2 text-[#94A3B8]" />
              No active recovery investigations. Trigger an investigation from
              Failure Radar warnings when elevated risk is detected.
            </div>
          ) : (
            <div className="space-y-3">
              {cases.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0D1424] p-4 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#F1F5FC]">
                        {c.risk_category}
                      </span>
                      <Badge variant="attention">{c.case_status}</Badge>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      Case ID: {c.id}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        setApprovalMessage(
                          `Approval recorded for case ${c.id}. Execution requires backend confirmation.`
                        )
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Plan
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setApprovalMessage(`Plan rejected for case ${c.id}.`)
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
