import React from "react";
import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ModuleShellProps {
  title: string;
  description: string;
  plannedCapabilities: string[];
}

export function ModuleShell({
  title,
  description,
  plannedCapabilities,
}: ModuleShellProps) {
  return (
    <AppShell>
      <PageHeader
        title={title}
        description={description}
        badge="Part 1 Foundation Shell"
        actions={
          <Link href="/dashboard">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Command Center
            </Button>
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#35D6F2]" />
            <CardTitle>Module Architecture Ready</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
            This route is part of the TRUSTFLOW X Part 1 navigation and layout
            foundation. Backend services, authentication, and live AI/ML
            pipelines for this module will be implemented in upcoming phases.
          </p>

          <div>
            <p className="text-xs font-semibold text-[#F1F5FC] mb-2">
              Planned Capabilities for Upcoming Phases:
            </p>
            <ul className="space-y-1.5 text-xs text-[#94A3B8] list-disc list-inside">
              {plannedCapabilities.map((cap) => (
                <li key={cap}>{cap}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
