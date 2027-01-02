"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ProjectSummary } from "@/types/trustflow";

export function ProjectHealthTable({
  projects,
  badge = "Demo Data",
  description = "Simulated Project DNA stability and milestone progress",
}: {
  projects: ProjectSummary[];
  badge?: string;
  description?: string;
}) {
  const [selected, setSelected] = useState<ProjectSummary | null>(null);

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Project Health Overview</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Badge variant="cyan">{badge}</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-[#94A3B8]">
                  <th className="pb-3 font-medium">Project</th>
                  <th className="pb-3 font-medium">Client / Freelancer</th>
                  <th className="pb-3 font-medium">DNA Stability</th>
                  <th className="pb-3 font-medium">Milestone</th>
                  <th className="pb-3 font-medium">Status</th>
                  <th className="pb-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
        {projects.length === 0 && (
          <tr>
            <td colSpan={6} className="py-6 text-center text-xs text-[#94A3B8]">
              No projects visible yet — the database may be empty or awaiting migrations.
            </td>
          </tr>
        )}
        {projects.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-[#F1F5FC]">{p.name}</p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Due {p.dueDate}
                      </p>
                    </td>
                    <td className="py-3.5 pr-4 text-[#94A3B8]">
                      {p.client} · {p.freelancer}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-[#F1F5FC]">
                      {p.dnaStabilityScore}%
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#35D6F2]"
                            style={{ width: `${p.milestoneProgress}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#94A3B8]">
                          {p.milestoneProgress}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge
                        variant={
                          p.riskLevel === "healthy"
                            ? "healthy"
                            : p.riskLevel === "attention"
                            ? "attention"
                            : "critical"
                        }
                      >
                        {p.riskLevel}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setSelected(p)}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || "Project Details"}
        description="Simulated Project DNA & Risk Inspection (Demo)"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[#111C30] p-3 border border-white/[0.06]">
                <p className="text-[#94A3B8]">Client</p>
                <p className="mt-1 font-medium text-[#F1F5FC]">
                  {selected.client}
                </p>
              </div>
              <div className="rounded-lg bg-[#111C30] p-3 border border-white/[0.06]">
                <p className="text-[#94A3B8]">Freelancer</p>
                <p className="mt-1 font-medium text-[#F1F5FC]">
                  {selected.freelancer}
                </p>
              </div>
              <div className="rounded-lg bg-[#111C30] p-3 border border-white/[0.06]">
                <p className="text-[#94A3B8]">Simulated DNA Score</p>
                <p className="mt-1 font-mono font-semibold text-[#35D6F2]">
                  {selected.dnaStabilityScore}%
                </p>
              </div>
              <div className="rounded-lg bg-[#111C30] p-3 border border-white/[0.06]">
                <p className="text-[#94A3B8]">Budget</p>
                <p className="mt-1 font-mono font-semibold text-[#F1F5FC]">
                  ${selected.budgetUsd.toLocaleString()}
                </p>
              </div>
            </div>

            {selected.deviationSignal && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-300">
                <p className="font-semibold">Simulated Deviation Signal</p>
                <p className="mt-1">{selected.deviationSignal}</p>
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
