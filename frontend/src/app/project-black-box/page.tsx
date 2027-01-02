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
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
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

// ---------------------------------------------------------------------------
// Client-side hash-chain re-verification.
// The canonical JSON must byte-match the backend (backend/app/services/blackbox.py):
//   json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
// which means: sorted keys, no whitespace, and ensure_ascii=True escaping
// (every non-ASCII character is written as \uXXXX, astral chars as surrogate
// pairs). Genesis hash is 64 zeros; event_hash = SHA-256(canonical + prev).
// ---------------------------------------------------------------------------

const GENESIS_HASH = "0".repeat(64);

function escapeNonAscii(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if (code < 0x80) {
      out += ch;
    } else if (code > 0xffff) {
      const hi = Math.floor((code - 0x10000) / 0x400) + 0xd800;
      const lo = ((code - 0x10000) % 0x400) + 0xdc00;
      out += "\\u" + hi.toString(16).padStart(4, "0") + "\\u" + lo.toString(16).padStart(4, "0");
    } else {
      out += "\\u" + code.toString(16).padStart(4, "0");
    }
  }
  return out;
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "number" || typeof value === "boolean") {
    return escapeNonAscii(JSON.stringify(value));
  }
  if (typeof value === "string") {
    return escapeNonAscii(JSON.stringify(value));
  }
  if (Array.isArray(value)) {
    return "[" + value.map((v) => canonicalJson(v)).join(",") + "]";
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return (
      "{" +
      keys.map((k) => escapeNonAscii(JSON.stringify(k)) + ":" + canonicalJson(obj[k])).join(",") +
      "}"
    );
  }
  return "null";
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

interface IntegrityResult {
  status: "VERIFIED" | "TAMPER_DETECTED" | "INCOMPLETE_CHAIN" | "EMPTY";
  failedSequence?: number;
  reason?: string;
}

async function verifyBlackBoxChain(
  events: BlackBoxEvent[]
): Promise<IntegrityResult> {
  if (events.length === 0) return { status: "EMPTY" };

  const asc = [...events].sort((a, b) => a.sequence_number - b.sequence_number);

  // 1. Sequence completeness: exactly 1..N with no gaps.
  for (let i = 0; i < asc.length; i++) {
    if (asc[i].sequence_number !== i + 1) {
      return {
        status: "INCOMPLETE_CHAIN",
        failedSequence: asc[i].sequence_number,
        reason: `sequence gap: expected #${i + 1}, found #${asc[i].sequence_number}`,
      };
    }
  }

  // 2. Hash linkage and per-event hash recomputation.
  let prev = GENESIS_HASH;
  for (const evt of asc) {
    if ((evt.hash_algorithm || "SHA-256") !== "SHA-256") {
      return {
        status: "INCOMPLETE_CHAIN",
        failedSequence: evt.sequence_number,
        reason: `unsupported hash algorithm "${evt.hash_algorithm}" at #${evt.sequence_number}`,
      };
    }
    if (evt.previous_hash !== prev) {
      return {
        status: "TAMPER_DETECTED",
        failedSequence: evt.sequence_number,
        reason: `previous_hash of #${evt.sequence_number} does not match the chain`,
      };
    }
    const recomputed = await sha256Hex(canonicalJson(evt.payload) + prev);
    if (recomputed !== evt.event_hash) {
      return {
        status: "TAMPER_DETECTED",
        failedSequence: evt.sequence_number,
        reason: `recomputed SHA-256 of event #${evt.sequence_number} does not match its stored event_hash`,
      };
    }
    prev = evt.event_hash;
  }
  return { status: "VERIFIED" };
}

export default function ProjectBlackBoxPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [events, setEvents] = useState<BlackBoxEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<BlackBoxEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);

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
    if (res.error) console.error("[blackbox] projects query failed:", res.error);
    setDbStatus(classifyDbResults([res]));
    const list = (res.data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
    setLoading(false);
  }, [profile, selectedProjectId]);

  const loadBlackBoxEvents = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const evtRes = await supabase
      .from("project_blackbox_events")
      .select("*")
      .eq("project_id", selectedProjectId)
      .order("sequence_number", { ascending: false });
    if (evtRes.error) console.error("[blackbox] project_blackbox_events query failed:", evtRes.error);
    setDbStatus(classifyDbResults([evtRes]));
    setEvents((evtRes.data as BlackBoxEvent[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadBlackBoxEvents();
  }, [loadBlackBoxEvents]);

  // Re-verify the hash chain in the browser whenever the ledger changes.
  useEffect(() => {
    let cancelled = false;
    verifyBlackBoxChain(events).then((result) => {
      if (!cancelled) setIntegrity(result);
    });
    return () => {
      cancelled = true;
    };
  }, [events]);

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
      <DbStatusNotice status={dbStatus} />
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
          value={
            !integrity || integrity.status === "EMPTY"
              ? "—"
              : integrity.status === "VERIFIED"
              ? "VERIFIED"
              : integrity.status
          }
          subtitle={
            integrity?.status === "TAMPER_DETECTED" || integrity?.status === "INCOMPLETE_CHAIN"
              ? integrity.reason || "Chain re-verification failed"
              : "Re-verified in browser: linkage + SHA-256 recompute"
          }
          icon={ShieldCheck}
          tone={
            integrity?.status === "VERIFIED"
              ? "healthy"
              : integrity?.status === "TAMPER_DETECTED"
              ? "critical"
              : integrity?.status === "INCOMPLETE_CHAIN"
              ? "attention"
              : "default"
          }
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
