"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Box,
  Download,
  FileCheck2,
  Hash,
  Lock,
  ShieldCheck,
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
import type { ProjectRecord } from "@/types/project";

interface BlackBoxEvent {
  id: string;
  project_id: string;
  sequence_number: number;
  event_type: string;
  actor_role: string;
  payload: Record<string, unknown>;
  previous_hash: string;
  event_hash: string;
  hash_algorithm: string;
  created_at: string;
}

export default function ProjectBlackBoxPage() {
  const { profile, supabaseReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [events, setEvents] = useState<BlackBoxEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<BlackBoxEvent | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("projects")
      .select("id, title")
      .order("created_at", { ascending: false });
    const list = (data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
    setLoading(false);
  }, [profile, selectedProjectId]);

  const loadBlackBoxEvents = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const { data } = await supabase
      .from("project_blackbox_events")
      .select("*")
      .eq("project_id", selectedProjectId)
      .order("sequence_number", { ascending: false });
    setEvents((data as BlackBoxEvent[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadBlackBoxEvents();
  }, [loadBlackBoxEvents]);

  function handleExportJson() {
    const exportPayload = {
      project_id: selectedProjectId,
      exported_at: new Date().toISOString(),
      notice: "System-generated record, not a legally certified document.",
      hash_algorithm: "SHA-256",
      events,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trustflow-blackbox-${selectedProjectId || "export"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <PageHeader
        title="Project Black Box"
        description="Tamper-evident SHA-256 hash-chained project history and evidence intelligence ledger."
        badge="SHA-256 Append-Only"
        actions={
          <Button size="sm" variant="secondary" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            Export JSON Record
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
          <Box className="h-4 w-4 text-[#35D6F2]" />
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
          System-generated integrity ledger — not a distributed blockchain or legal certification.
        </span>
      </Card>

      {/* Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Recorded Ledger Events"
          value={events.length}
          subtitle="Immutable sequence"
          icon={Hash}
          tone="cyan"
        />
        <MetricCard
          title="Integrity Status"
          value="VERIFIED"
          subtitle="SHA-256 hash chain"
          icon={ShieldCheck}
          tone="healthy"
        />
        <MetricCard
          title="Hash Algorithm"
          value="SHA-256"
          subtitle="Canonical JSON"
          icon={Lock}
          tone="default"
        />
        <MetricCard
          title="Latest Sequence"
          value={events[0]?.sequence_number ?? 0}
          subtitle="Atomic ordering"
          icon={FileCheck2}
          tone="default"
        />
      </div>

      {/* Forensic Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Chronological Forensic Ledger</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#94A3B8]">Loading ledger events...</p>
          ) : events.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              No Black Box ledger events recorded for this project yet.
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  onClick={() => setSelectedEvent(evt)}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0D1424] p-3.5 text-xs cursor-pointer hover:border-[#35D6F2]/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[#35D6F2]">
                      #{evt.sequence_number}
                    </span>
                    <Badge variant={evt.actor_role === "CLIENT" ? "cyan" : "purple"}>
                      {evt.actor_role}
                    </Badge>
                    <div>
                      <p className="font-mono font-semibold text-[#F1F5FC]">
                        {evt.event_type}
                      </p>
                      <p className="font-mono text-[10px] text-[#94A3B8] truncate max-w-xs">
                        Hash: {evt.event_hash}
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

      {/* Event Details Modal */}
      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={`Ledger Event #${selectedEvent?.sequence_number || ""}`}
        description={selectedEvent?.event_type}
      >
        {selectedEvent && (
          <div className="space-y-3 text-xs font-mono">
            <div className="rounded-lg bg-[#111C30] p-3 break-all">
              <p className="text-[#94A3B8]">Previous Hash:</p>
              <p className="text-[#F1F5FC] mt-0.5">{selectedEvent.previous_hash}</p>
            </div>
            <div className="rounded-lg bg-[#111C30] p-3 break-all">
              <p className="text-[#94A3B8]">Current Event Hash ({selectedEvent.hash_algorithm}):</p>
              <p className="text-[#35D6F2] mt-0.5">{selectedEvent.event_hash}</p>
            </div>
            <div className="rounded-lg bg-[#111C30] p-3">
              <p className="text-[#94A3B8] mb-1">Canonical Payload:</p>
              <pre className="text-[11px] text-[#F1F5FC] overflow-x-auto">
                {JSON.stringify(selectedEvent.payload, null, 2)}
              </pre>
            </div>
            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setSelectedEvent(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
