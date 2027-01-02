import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActivityEvent } from "@/types/trustflow";

export function ActivityTimeline({
  events,
  badge = "Simulated",
  description = "Recent simulated DNA & milestone events",
}: {
  events: ActivityEvent[];
  badge?: string;
  description?: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Project Activity Timeline</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge variant="default">{badge}</Badge>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-xs text-[#94A3B8]">
            No project events recorded yet — activity will appear here as it happens.
          </p>
        ) : (
        <div className="space-y-4">
          {events.map((evt) => (
            <div
              key={evt.id}
              className="relative pl-4 border-l border-white/10 pb-1 last:pb-0"
            >
              <span
                className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ${
                  evt.severity === "critical"
                    ? "bg-rose-400"
                    : evt.severity === "attention"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#F1F5FC]">
                  {evt.title}
                </p>
                <span className="text-[10px] text-[#94A3B8] shrink-0">
                  {evt.timestamp}
                </span>
              </div>
              <p className="text-[11px] text-[#35D6F2] mt-0.5">
                {evt.projectName}
              </p>
              <p className="text-[11px] text-[#94A3B8] mt-1 leading-relaxed">
                {evt.description}
              </p>
            </div>
          ))}
        </div>
        )}
      </CardContent>
    </Card>
  );
}
