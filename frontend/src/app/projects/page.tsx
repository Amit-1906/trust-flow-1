"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FolderKanban,
  Mail,
  Plus,
  Search,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { recordProjectEvent } from "@/lib/projects/service";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import { DbStatusNotice } from "@/components/shared/db-status-notice";
import { classifyDbResults, type DbStatus } from "@/lib/supabase/query-status";
import type {
  ProjectInvitationRecord,
  ProjectRecord,
} from "@/types/project";

export default function ProjectsPage() {
  const { profile, supabaseReady } = useAuth();
  const [dbStatus, setDbStatus] = useState<DbStatus>("ok");
  const [actionError, setActionError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [invitations, setInvitations] = useState<ProjectInvitationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const loadData = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) {
      setLoading(false);
      return;
    }

    setLoading(true);
    // Invitations are per-user; anonymous visitors in public test mode have none.
    const [projRes, invRes] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false }),
      profile
        ? supabase
            .from("project_invitations")
            .select("*, project:projects(title, category, budget, currency)")
            .eq("recipient_id", profile.id)
            .eq("status", "Pending")
            .order("created_at", { ascending: false })
        : Promise.resolve({
            data: null,
            error: null,
          } as { data: ProjectInvitationRecord[] | null; error: null }),
    ]);

    if (projRes.error) console.error("[projects] projects query failed:", projRes.error);
    if (invRes.error) console.error("[projects] project_invitations query failed:", invRes.error);
    setDbStatus(classifyDbResults([projRes, invRes]));
    setProjects((projRes.data as ProjectRecord[]) || []);
    setInvitations((invRes.data as ProjectInvitationRecord[]) || []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleRespondInvitation(
    inv: ProjectInvitationRecord,
    decision: "Accepted" | "Rejected"
  ) {
    if (!profile) return;
    const supabase = createClient();
    if (!supabase) return;

    const { error: invErr } = await supabase
      .from("project_invitations")
      .update({ status: decision })
      .eq("id", inv.id);
    if (invErr) {
      console.error("[projects] invitation update failed:", invErr);
      setActionError(
        `Could not ${decision.toLowerCase()} the invitation: ${invErr.message}`
      );
      return;
    }

    if (decision === "Accepted") {
      const { error: memberErr } = await supabase.from("project_members").insert({
        project_id: inv.project_id,
        user_id: profile.id,
        role: "FREELANCER",
        membership_status: "Active",
      });
      if (memberErr) {
        console.error("[projects] project_members insert failed:", memberErr);
        setActionError(
          `Invitation accepted, but adding you as a project member failed: ${memberErr.message}`
        );
        return;
      }

      const { error: statusErr } = await supabase
        .from("projects")
        .update({ status: "Active" })
        .eq("id", inv.project_id);
      if (statusErr) {
        console.error("[projects] project status update failed:", statusErr);
        setActionError(
          `Invitation accepted, but activating the project failed: ${statusErr.message}`
        );
      }

      await recordProjectEvent({
        projectId: inv.project_id,
        actorId: profile.id,
        actorRole: "FREELANCER",
        eventType: "invitation_accepted",
        metadata: { invitation_id: inv.id },
      });
    }

    await loadData();
  }

  const filtered = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <AppShell>
      {actionError && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
          {actionError}
        </div>
      )}
      <DbStatusNotice status={dbStatus} />
      <PageHeader
        title="Projects"
        description="Manage authorized project workspaces, scope, and freelancer invitations."
        actions={
          profile?.role === "CLIENT" ? (
            <Link href="/projects/new">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Create Project
              </Button>
            </Link>
          ) : undefined
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <Card className="mb-6 border-[#35D6F2]/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#35D6F2]" />
              <CardTitle>Pending Project Invitations</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#0D1424] p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F1F5FC]">
                    {inv.project?.title || "Project Invitation"}
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    {inv.invitation_message || "You have been invited to collaborate."}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleRespondInvitation(inv, "Accepted")}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRespondInvitation(inv, "Rejected")}
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title or category..."
            className="w-full rounded-lg border border-white/10 bg-[#111C30] py-2 pl-9 pr-3 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-sm text-[#F1F5FC]"
        >
          <option value="ALL">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Active">Active</option>
          <option value="Completed">Completed</option>
          <option value="Paused">Paused</option>
        </select>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <p className="text-xs text-[#94A3B8]">Loading projects...</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <FolderKanban className="h-8 w-8 text-[#94A3B8] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#F1F5FC]">No projects found</p>
          <p className="text-xs text-[#94A3B8] mt-1">
            {profile?.role === "CLIENT"
              ? "Create your first project to start tracking milestones and Project DNA."
              : "Projects you are invited to and accept will appear here."}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card key={p.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <Badge variant={p.status === "Active" ? "healthy" : "cyan"}>
                    {p.status}
                  </Badge>
                  <span className="text-xs font-mono text-[#35D6F2]">
                    {p.budget.toLocaleString()} {p.currency}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#F1F5FC]">
                  {p.title}
                </h3>
                <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                  {p.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Due {p.expected_end_date}</span>
                <Link href={`/projects/${p.id}`}>
                  <Button size="sm" variant="secondary">
                    Open Workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
