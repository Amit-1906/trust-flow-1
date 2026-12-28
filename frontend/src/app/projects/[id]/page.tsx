"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Layers,
  Plus,
  Send,
  Shield,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { recordProjectEvent } from "@/lib/projects/service";
import type {
  MilestoneRecord,
  MilestoneSubmissionRecord,
  PaymentLedgerRecord,
  ProjectEventRecord,
  ProjectRecord,
} from "@/types/project";

const TABS = [
  "Overview",
  "Scope & Requirements",
  "Milestones",
  "Activity Timeline",
  "Files & Evidence",
  "Team Members",
  "Financial Overview",
  "Project Intelligence",
] as const;

type TabType = (typeof TABS)[number];

function ProjectWorkspaceContent() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const { profile } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>("Overview");
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [events, setEvents] = useState<ProjectEventRecord[]>([]);
  const [payments, setPayments] = useState<PaymentLedgerRecord[]>([]);
  const [submissions, setSubmissions] = useState<MilestoneSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [submitModalMs, setSubmitModalMs] = useState<MilestoneRecord | null>(null);
  const [submitNotes, setSubmitNotes] = useState("");
  const [submitUrls, setSubmitUrls] = useState("");

  const [revisionModalMs, setRevisionModalMs] = useState<MilestoneRecord | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMsg, setInviteMsg] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [newMsTitle, setNewMsTitle] = useState("");
  const [newMsAmount, setNewMsAmount] = useState("");
  const [newMsDeadline, setNewMsDeadline] = useState("");
  const [showNewMs, setShowNewMs] = useState(false);

  const loadWorkspace = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !projectId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const [
      { data: proj },
      { data: ms },
      { data: evts },
      { data: pays },
    ] = await Promise.all([
      supabase.from("projects").select("*").eq("id", projectId).single(),
      supabase
        .from("milestones")
        .select("*")
        .eq("project_id", projectId)
        .order("deadline", { ascending: true }),
      supabase
        .from("project_events")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("payment_records")
        .select("*")
        .eq("project_id", projectId)
        .order("recorded_at", { ascending: false }),
    ]);

    setProject((proj as ProjectRecord) || null);
    const msList = (ms as MilestoneRecord[]) || [];
    setMilestones(msList);
    setEvents((evts as ProjectEventRecord[]) || []);
    setPayments((pays as PaymentLedgerRecord[]) || []);

    if (msList.length > 0) {
      const { data: subs } = await supabase
        .from("milestone_submissions")
        .select("*")
        .in(
          "milestone_id",
          msList.map((m) => m.id)
        )
        .order("submitted_at", { ascending: false });
      setSubmissions((subs as MilestoneSubmissionRecord[]) || []);
    }

    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const isClient = profile?.role === "CLIENT" && project?.client_id === profile?.id;
  const isFreelancer = profile?.role === "FREELANCER";

  const approvedCount = milestones.filter((m) => m.status === "Approved").length;
  const completionPct =
    milestones.length > 0
      ? Math.round((approvedCount / milestones.length) * 100)
      : 0;

  const allocatedTotal = milestones.reduce((s, m) => s + Number(m.amount), 0);
  const approvedTotal = milestones
    .filter((m) => m.status === "Approved")
    .reduce((s, m) => s + Number(m.amount), 0);
  const pendingTotal = allocatedTotal - approvedTotal;
  const remainingBudget = (project?.budget || 0) - allocatedTotal;

  async function handleStartMilestone(ms: MilestoneRecord) {
    if (!profile || !isFreelancer) return;
    const supabase = createClient();
    if (!supabase) return;

    await supabase
      .from("milestones")
      .update({ status: "In Progress" })
      .eq("id", ms.id);

    await recordProjectEvent({
      projectId,
      actorId: profile.id,
      actorRole: "FREELANCER",
      eventType: "milestone_started",
      metadata: { milestone_id: ms.id, title: ms.title },
    });
    await loadWorkspace();
  }

  async function handleSubmitMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !submitModalMs) return;
    const supabase = createClient();
    if (!supabase) return;

    const urls = submitUrls
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);

    await supabase.from("milestone_submissions").insert({
      milestone_id: submitModalMs.id,
      submitted_by: profile.id,
      description: submitNotes.trim(),
      evidence_urls: urls,
      status: "Submitted",
    });

    await supabase
      .from("milestones")
      .update({ status: "Submitted" })
      .eq("id", submitModalMs.id);

    await recordProjectEvent({
      projectId,
      actorId: profile.id,
      actorRole: profile.role,
      eventType: "milestone_submitted",
      metadata: { milestone_id: submitModalMs.id, title: submitModalMs.title },
    });

    setSubmitModalMs(null);
    setSubmitNotes("");
    setSubmitUrls("");
    await loadWorkspace();
  }

  async function handleApproveMilestone(ms: MilestoneRecord) {
    if (!profile || !isClient) return;
    const supabase = createClient();
    if (!supabase) return;

    await supabase
      .from("milestones")
      .update({ status: "Approved" })
      .eq("id", ms.id);

    await supabase.from("payment_records").insert({
      project_id: projectId,
      milestone_id: ms.id,
      amount: ms.amount,
      currency: project?.currency || "USD",
      payment_status: "Payment Recorded",
    });

    await recordProjectEvent({
      projectId,
      actorId: profile.id,
      actorRole: "CLIENT",
      eventType: "milestone_approved",
      metadata: { milestone_id: ms.id, title: ms.title, amount: ms.amount },
    });
    await loadWorkspace();
  }

  async function handleRequestRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !isClient || !revisionModalMs) return;
    const supabase = createClient();
    if (!supabase) return;

    await supabase
      .from("milestones")
      .update({ status: "Revision Requested" })
      .eq("id", revisionModalMs.id);

    await recordProjectEvent({
      projectId,
      actorId: profile.id,
      actorRole: "CLIENT",
      eventType: "revision_requested",
      metadata: {
        milestone_id: revisionModalMs.id,
        feedback: revisionFeedback.trim(),
      },
    });

    setRevisionModalMs(null);
    setRevisionFeedback("");
    await loadWorkspace();
  }

  async function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !isClient || !project) return;
    const amt = parseFloat(newMsAmount) || 0;
    if (allocatedTotal + amt > Number(project.budget)) {
      setActionMsg("Cannot exceed total project budget.");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const { data: created } = await supabase
      .from("milestones")
      .insert({
        project_id: projectId,
        title: newMsTitle.trim(),
        amount: amt,
        deadline: newMsDeadline || project.expected_end_date,
        status: "Not Started",
        created_by: profile.id,
      })
      .select()
      .single();

    if (created) {
      await recordProjectEvent({
        projectId,
        actorId: profile.id,
        actorRole: "CLIENT",
        eventType: "milestone_created",
        metadata: { milestone_id: created.id, title: created.title },
      });
    }

    setNewMsTitle("");
    setNewMsAmount("");
    setShowNewMs(false);
    await loadWorkspace();
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !isClient) return;
    const supabase = createClient();
    if (!supabase) return;

    setActionMsg(null);
    const { data: freelancer } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("email", inviteEmail.trim())
      .eq("role", "FREELANCER")
      .single();

    if (!freelancer) {
      setActionMsg("No freelancer found with that email.");
      return;
    }

    const { error: invErr } = await supabase.from("project_invitations").insert({
      project_id: projectId,
      sender_id: profile.id,
      recipient_id: freelancer.id,
      invitation_message: inviteMsg.trim() || null,
      status: "Pending",
    });

    if (invErr) {
      setActionMsg("Invitation already pending or could not be sent.");
      return;
    }

    await recordProjectEvent({
      projectId,
      actorId: profile.id,
      actorRole: "CLIENT",
      eventType: "invitation_sent",
      metadata: { recipient_id: freelancer.id },
    });

    setInviteEmail("");
    setInviteMsg("");
    setActionMsg("Invitation sent successfully.");
  }

  if (loading) {
    return (
      <AppShell>
        <p className="text-xs text-[#94A3B8]">Loading project workspace...</p>
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-[#F1F5FC]">
            Project not found or access restricted.
          </p>
          <Link href="/projects" className="mt-4 inline-block">
            <Button size="sm" variant="secondary">
              Back to Projects
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        title={project.title}
        description={project.description}
        badge={project.status}
        actions={
          <Link href="/projects">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              All Projects
            </Button>
          </Link>
        }
      />

      {/* 8-Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3 mb-6">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab
                ? "bg-[#35D6F2]/15 text-[#35D6F2] border border-[#35D6F2]/30"
                : "text-[#94A3B8] hover:bg-white/5 hover:text-[#F1F5FC]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "Overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Project Budget</p>
              <p className="mt-1 text-xl font-bold text-[#35D6F2]">
                {Number(project.budget).toLocaleString()} {project.currency}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Completion</p>
              <p className="mt-1 text-xl font-bold text-[#F1F5FC]">
                {completionPct}%
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#35D6F2]"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Start Date</p>
              <p className="mt-1 text-sm font-semibold text-[#F1F5FC]">
                {project.start_date}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Expected Completion</p>
              <p className="mt-1 text-sm font-semibold text-[#F1F5FC]">
                {project.expected_end_date}
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Scope & Requirements */}
      {activeTab === "Scope & Requirements" && (
        <Card className="p-6 space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-[#F1F5FC]">
            Project Scope
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-[#94A3B8] font-medium">Objectives</p>
              <p className="mt-1 text-[#F1F5FC]">
                {project.scope?.objectives || "Not specified"}
              </p>
            </div>
            <div>
              <p className="text-[#94A3B8] font-medium">Deliverables</p>
              <p className="mt-1 text-[#F1F5FC]">
                {project.scope?.deliverables || "Not specified"}
              </p>
            </div>
            <div>
              <p className="text-[#94A3B8] font-medium">
                Functional Requirements
              </p>
              <p className="mt-1 text-[#F1F5FC]">
                {project.scope?.functional_requirements || "Not specified"}
              </p>
            </div>
            <div>
              <p className="text-[#94A3B8] font-medium">Revision Policy</p>
              <p className="mt-1 text-[#F1F5FC]">
                {project.scope?.revision_policy || "Standard"}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Tab 3: Milestones */}
      {activeTab === "Milestones" && (
        <div className="space-y-4">
          {isClient && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setShowNewMs(!showNewMs)}>
                <Plus className="h-3.5 w-3.5" />
                Add Milestone
              </Button>
            </div>
          )}

          {showNewMs && (
            <Card className="p-4">
              <form
                onSubmit={handleCreateMilestone}
                className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Milestone title"
                  value={newMsTitle}
                  onChange={(e) => setNewMsTitle(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
                />
                <input
                  type="number"
                  required
                  placeholder="Amount"
                  value={newMsAmount}
                  onChange={(e) => setNewMsAmount(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
                />
                <input
                  type="date"
                  required
                  value={newMsDeadline}
                  onChange={(e) => setNewMsDeadline(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
                />
                <Button type="submit" size="sm">
                  Save Milestone
                </Button>
              </form>
            </Card>
          )}

          <div className="space-y-3">
            {milestones.map((ms) => (
              <Card key={ms.id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F1F5FC]">
                        {ms.title}
                      </span>
                      <Badge
                        variant={
                          ms.status === "Approved"
                            ? "healthy"
                            : ms.status === "Revision Requested"
                            ? "critical"
                            : "cyan"
                        }
                      >
                        {ms.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      Due {ms.deadline} ·{" "}
                      <span className="font-mono text-[#F1F5FC]">
                        {Number(ms.amount).toLocaleString()} {project.currency}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isFreelancer && ms.status === "Not Started" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleStartMilestone(ms)}
                      >
                        Start Work
                      </Button>
                    )}
                    {isFreelancer &&
                      (ms.status === "In Progress" ||
                        ms.status === "Revision Requested") && (
                        <Button
                          size="sm"
                          onClick={() => setSubmitModalMs(ms)}
                        >
                          Submit Deliverables
                        </Button>
                      )}
                    {isClient && ms.status === "Submitted" && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleApproveMilestone(ms)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRevisionModalMs(ms)}
                        >
                          Request Revision
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Activity Timeline */}
      {activeTab === "Activity Timeline" && (
        <Card className="p-5">
          <div className="space-y-4">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start justify-between gap-4 border-l border-white/10 pl-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[#F1F5FC]">
                    {evt.event_type}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Actor Role: {evt.actor_role}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  {new Date(evt.created_at).toUTCString()}
                </span>
              </div>
            ))}
            {events.length === 0 && (
              <p className="text-xs text-[#94A3B8]">No events recorded yet.</p>
            )}
          </div>
        </Card>
      )}

      {/* Tab 5: Files & Evidence */}
      {activeTab === "Files & Evidence" && (
        <Card className="p-5 space-y-3">
          {submissions.map((sub) => (
            <div
              key={sub.id}
              className="rounded-lg border border-white/[0.08] bg-[#0D1424] p-3 text-xs"
            >
              <p className="font-medium text-[#F1F5FC]">{sub.description}</p>
              {sub.evidence_urls.length > 0 && (
                <p className="mt-1 text-[#35D6F2]">
                  Evidence: {sub.evidence_urls.join(", ")}
                </p>
              )}
            </div>
          ))}
          {submissions.length === 0 && (
            <p className="text-xs text-[#94A3B8]">
              No deliverable submissions yet.
            </p>
          )}
        </Card>
      )}

      {/* Tab 6: Team Members */}
      {activeTab === "Team Members" && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#35D6F2]" />
            <h3 className="text-sm font-semibold text-[#F1F5FC]">
              Invite Freelancer
            </h3>
          </div>
          {actionMsg && (
            <p className="text-xs text-[#35D6F2]">{actionMsg}</p>
          )}
          {isClient ? (
            <form onSubmit={handleSendInvite} className="space-y-3 max-w-md">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Freelancer email address"
                className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
              />
              <input
                type="text"
                value={inviteMsg}
                onChange={(e) => setInviteMsg(e.target.value)}
                placeholder="Invitation message (optional)"
                className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-xs text-[#F1F5FC]"
              />
              <Button type="submit" size="sm">
                <Send className="h-3.5 w-3.5" />
                Send Invitation
              </Button>
            </form>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              Only the project owner can issue invitations.
            </p>
          )}
        </Card>
      )}

      {/* Tab 7: Financial Overview */}
      {activeTab === "Financial Overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Agreed Budget</p>
              <p className="mt-1 text-lg font-bold text-[#F1F5FC]">
                {Number(project.budget).toLocaleString()} {project.currency}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Allocated Milestones</p>
              <p className="mt-1 text-lg font-bold text-[#35D6F2]">
                {allocatedTotal.toLocaleString()} {project.currency}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Approved / Recorded</p>
              <p className="mt-1 text-lg font-bold text-emerald-400">
                {approvedTotal.toLocaleString()} {project.currency}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-[#94A3B8]">Remaining Budget</p>
              <p className="mt-1 text-lg font-bold text-[#94A3B8]">
                {remainingBudget.toLocaleString()} {project.currency}
              </p>
            </Card>
          </div>
          <Card className="p-4 text-xs text-[#94A3B8]">
            Prototype Payment Ledger ({payments.length} recorded entries). No
            real financial transactions are processed in Part 3.
          </Card>
        </div>
      )}

      {/* Tab 8: Project Intelligence */}
      {activeTab === "Project Intelligence" && (
        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#35D6F2]" />
            <CardTitle>Project DNA Event Foundation</CardTitle>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {events.length} structured UTC events have been recorded for this
            project. Predictive Project DNA modeling will be connected in PART 4
            and PART 5.
          </p>
        </Card>
      )}

      {/* Submit Deliverables Modal */}
      <Modal
        open={Boolean(submitModalMs)}
        onClose={() => setSubmitModalMs(null)}
        title={`Submit Deliverables: ${submitModalMs?.title || ""}`}
      >
        <form onSubmit={handleSubmitMilestone} className="space-y-4">
          <textarea
            required
            rows={3}
            value={submitNotes}
            onChange={(e) => setSubmitNotes(e.target.value)}
            placeholder="Describe completed deliverables..."
            className="w-full rounded-lg border border-white/10 bg-[#111C30] p-3 text-xs text-[#F1F5FC]"
          />
          <input
            type="text"
            value={submitUrls}
            onChange={(e) => setSubmitUrls(e.target.value)}
            placeholder="Evidence URLs (comma-separated)"
            className="w-full rounded-lg border border-white/10 bg-[#111C30] p-3 text-xs text-[#F1F5FC]"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSubmitModalMs(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Submit Work</Button>
          </div>
        </form>
      </Modal>

      {/* Request Revision Modal */}
      <Modal
        open={Boolean(revisionModalMs)}
        onClose={() => setRevisionModalMs(null)}
        title={`Request Revision: ${revisionModalMs?.title || ""}`}
      >
        <form onSubmit={handleRequestRevision} className="space-y-4">
          <textarea
            required
            rows={3}
            value={revisionFeedback}
            onChange={(e) => setRevisionFeedback(e.target.value)}
            placeholder="Provide clear revision feedback..."
            className="w-full rounded-lg border border-white/10 bg-[#111C30] p-3 text-xs text-[#F1F5FC]"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRevisionModalMs(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Send Revision Request</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function ProjectWorkspacePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#080D18] p-6 text-xs text-[#94A3B8]">Loading workspace...</div>}>
      <ProjectWorkspaceContent />
    </Suspense>
  );
}
