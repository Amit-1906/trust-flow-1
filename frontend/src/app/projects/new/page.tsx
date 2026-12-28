"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { recordProjectEvent } from "@/lib/projects/service";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

const STEPS = [
  "Basic Information",
  "Project Scope",
  "Financial Information",
  "Project Timeline",
  "Review & Create",
];

interface DraftMilestone {
  title: string;
  deliverables: string;
  amount: string;
  deadline: string;
  priority: string;
}

export default function NewProjectPage() {
  const router = useRouter();
  const { profile, supabaseReady } = useAuth();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Basic Info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("AI & Data Systems");
  const [projectType, setProjectType] = useState("Fixed Scope");
  const [skills, setSkills] = useState("");
  const [visibility, setVisibility] = useState("Private");

  // Step 2: Scope
  const [objectives, setObjectives] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [functionalReqs, setFunctionalReqs] = useState("");
  const [technicalReqs, setTechnicalReqs] = useState("");
  const [expectedOutcomes, setExpectedOutcomes] = useState("");
  const [revisionPolicy, setRevisionPolicy] = useState("Up to 2 revisions per milestone");

  // Step 3 & 4: Financials & Timeline
  const [budget, setBudget] = useState("15000");
  const [currency, setCurrency] = useState("USD");
  const [paymentStructure, setPaymentStructure] = useState("Milestone-based");
  const [startDate, setStartDate] = useState("");
  const [expectedEndDate, setExpectedEndDate] = useState("");
  const [priority, setPriority] = useState("High");

  const [milestones, setMilestones] = useState<DraftMilestone[]>([
    {
      title: "Architecture & Core Setup",
      deliverables: "System design & initial repository",
      amount: "5000",
      deadline: "",
      priority: "High",
    },
  ]);

  const totalAllocated = milestones.reduce(
    (sum, m) => sum + ( parseFloat(m.amount) || 0 ),
    0
  );
  const totalBudget = parseFloat(budget) || 0;

  function addMilestone() {
    setMilestones([
      ...milestones,
      {
        title: "",
        deliverables: "",
        amount: "0",
        deadline: expectedEndDate || startDate,
        priority: "Medium",
      },
    ]);
  }

  function removeMilestone(idx: number) {
    setMilestones(milestones.filter((_, i) => i !== idx));
  }

  async function handleCreateProject() {
    setError(null);
    if (!profile) {
      setError("You must be signed in as a Client to create a project.");
      return;
    }
    if (profile.role !== "CLIENT") {
      setError("Only Client accounts can create projects.");
      return;
    }
    if (!title.trim() || !description.trim() || !expectedEndDate) {
      setError("Please complete all required project fields and dates.");
      return;
    }
    if (expectedEndDate < startDate) {
      setError("Expected completion date must be on or after start date.");
      return;
    }
    if (totalAllocated > totalBudget) {
      setError("Allocated milestone amounts cannot exceed total project budget.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSubmitting(true);

    const { data: project, error: projError } = await supabase
      .from("projects")
      .insert({
        client_id: profile.id,
        title: title.trim(),
        description: description.trim(),
        category,
        project_type: projectType,
        required_skills: skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        visibility,
        scope: {
          objectives,
          deliverables,
          functional_requirements: functionalReqs,
          technical_requirements: technicalReqs,
          expected_outcomes: expectedOutcomes,
          revision_policy: revisionPolicy,
        },
        budget: totalBudget,
        currency,
        payment_structure: paymentStructure,
        start_date: startDate,
        expected_end_date: expectedEndDate,
        priority,
        status: "Draft",
      })
      .select()
      .single();

    if (projError || !project) {
      setError(projError?.message || "Failed to create project.");
      setSubmitting(false);
      return;
    }

    // Add client as active project member
    await supabase.from("project_members").insert({
      project_id: project.id,
      user_id: profile.id,
      role: "CLIENT",
      membership_status: "Active",
    });

    await recordProjectEvent({
      projectId: project.id,
      actorId: profile.id,
      actorRole: "CLIENT",
      eventType: "project_created",
      metadata: { title: project.title, budget: totalBudget, currency },
    });

    // Create initial milestones
    for (const m of milestones) {
      if (!m.title.trim()) continue;
      const { data: createdMs } = await supabase
        .from("milestones")
        .insert({
          project_id: project.id,
          title: m.title.trim(),
          deliverables: m.deliverables.trim(),
          amount: parseFloat(m.amount) || 0,
          deadline: m.deadline || expectedEndDate,
          priority: m.priority,
          status: "Not Started",
          created_by: profile.id,
        })
        .select()
        .single();

      if (createdMs) {
        await recordProjectEvent({
          projectId: project.id,
          actorId: profile.id,
          actorRole: "CLIENT",
          eventType: "milestone_created",
          metadata: {
            milestone_id: createdMs.id,
            title: createdMs.title,
            amount: createdMs.amount,
          },
        });
      }
    }

    router.push(`/projects/${project.id}`);
  }

  return (
    <AppShell>
      <PageHeader
        title="Create New Project"
        description="Define scope, budget, milestones, and timeline with structured accountability."
        actions={
          <Link href="/projects">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Projects
            </Button>
          </Link>
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      <Card className="max-w-4xl">
        <CardContent className="p-6 space-y-6">
          {/* Stepper */}
          <div className="flex flex-wrap gap-2 pb-4 border-b border-white/[0.08]">
            {STEPS.map((label, idx) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  idx === step
                    ? "bg-[#35D6F2]/15 text-[#35D6F2] border border-[#35D6F2]/30"
                    : "bg-white/[0.03] text-[#94A3B8] hover:text-[#F1F5FC]"
                }`}
              >
                {idx + 1}. {label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Step 1 */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Project Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Enterprise Checkout & Escrow Core"
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Project Description *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the project goals and context..."
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2.5 text-sm text-[#F1F5FC]"
                  >
                    <option>AI & Data Systems</option>
                    <option>Web & SaaS Platform</option>
                    <option>Fintech & Payments</option>
                    <option>Mobile Engineering</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Project Type
                  </label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2.5 text-sm text-[#F1F5FC]"
                  >
                    <option>Fixed Scope</option>
                    <option>Retainer</option>
                    <option>Milestone Sprint</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Visibility
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2.5 text-sm text-[#F1F5FC]"
                  >
                    <option>Private</option>
                    <option>Invite Only</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Required Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Next.js, TypeScript, FastAPI, PostgreSQL"
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3.5 py-2.5 text-sm text-[#F1F5FC]"
                />
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Project Objectives
                  </label>
                  <textarea
                    rows={3}
                    value={objectives}
                    onChange={(e) => setObjectives(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Key Deliverables
                  </label>
                  <textarea
                    rows={3}
                    value={deliverables}
                    onChange={(e) => setDeliverables(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Functional Requirements
                  </label>
                  <textarea
                    rows={3}
                    value={functionalReqs}
                    onChange={(e) => setFunctionalReqs(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Technical Requirements
                  </label>
                  <textarea
                    rows={3}
                    value={technicalReqs}
                    onChange={(e) => setTechnicalReqs(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Expected Outcomes
                  </label>
                  <input
                    type="text"
                    value={expectedOutcomes}
                    onChange={(e) => setExpectedOutcomes(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Revision Policy
                  </label>
                  <input
                    type="text"
                    value={revisionPolicy}
                    onChange={(e) => setRevisionPolicy(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Financials */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Total Project Budget
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  >
                    <option>USD</option>
                    <option>EUR</option>
                    <option>GBP</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Payment Structure
                  </label>
                  <select
                    value={paymentStructure}
                    onChange={(e) => setPaymentStructure(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                  >
                    <option>Milestone-based</option>
                    <option>Phased Delivery</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#F1F5FC]">
                    Milestone Allocation ({totalAllocated.toLocaleString()} /{" "}
                    {totalBudget.toLocaleString()} {currency})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={addMilestone}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Milestone
                  </Button>
                </div>
                <div className="space-y-2">
                  {milestones.map((m, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-white/[0.08] bg-[#0D1424] p-3"
                    >
                      <input
                        type="text"
                        placeholder="Milestone title"
                        value={m.title}
                        onChange={(e) => {
                          const next = [...milestones];
                          next[idx].title = e.target.value;
                          setMilestones(next);
                        }}
                        className="sm:col-span-5 rounded border border-white/10 bg-[#111C30] px-2.5 py-1.5 text-xs text-[#F1F5FC]"
                      />
                      <input
                        type="number"
                        placeholder="Amount"
                        value={m.amount}
                        onChange={(e) => {
                          const next = [...milestones];
                          next[idx].amount = e.target.value;
                          setMilestones(next);
                        }}
                        className="sm:col-span-3 rounded border border-white/10 bg-[#111C30] px-2.5 py-1.5 text-xs text-[#F1F5FC]"
                      />
                      <input
                        type="date"
                        value={m.deadline}
                        onChange={(e) => {
                          const next = [...milestones];
                          next[idx].deadline = e.target.value;
                          setMilestones(next);
                        }}
                        className="sm:col-span-3 rounded border border-white/10 bg-[#111C30] px-2.5 py-1.5 text-xs text-[#F1F5FC]"
                      />
                      <button
                        type="button"
                        onClick={() => removeMilestone(idx)}
                        className="sm:col-span-1 flex justify-center text-rose-400 hover:text-rose-300 cursor-pointer"
                        aria-label="Remove milestone"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Timeline */}
          {step === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Start Date *
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Expected Completion Date *
                </label>
                <input
                  type="date"
                  value={expectedEndDate}
                  onChange={(e) => setExpectedEndDate(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D1424] px-3 py-2 text-sm text-[#F1F5FC]"
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                  <option>Critical</option>
                </select>
              </div>
            </div>
          )}

          {/* Step 5: Review */}
          {step === 4 && (
            <div className="space-y-3 text-xs rounded-xl border border-white/[0.08] bg-[#0D1424] p-4">
              <p className="text-sm font-semibold text-[#F1F5FC]">
                {title || "Untitled Project"}
              </p>
              <p className="text-[#94A3B8]">{description || "No description"}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div>
                  <span className="text-[#94A3B8]">Budget:</span>{" "}
                  <strong className="text-[#35D6F2]">
                    {totalBudget.toLocaleString()} {currency}
                  </strong>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Milestones:</span>{" "}
                  <strong>{milestones.length}</strong>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Start:</span>{" "}
                  <strong>{startDate}</strong>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Target End:</span>{" "}
                  <strong>{expectedEndDate || "Not set"}</strong>
                </div>
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
            <Button
              type="button"
              variant="secondary"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </Button>

            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep(step + 1)}>
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={submitting || !supabaseReady}
                onClick={handleCreateProject}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Create Project
                    <CheckCircle2 className="h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
