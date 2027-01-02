import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/auth";
import type { ProjectEventRecord } from "@/types/project";
import type { PostgrestError } from "@supabase/supabase-js";

export async function recordProjectEvent(params: {
  projectId: string;
  actorId: string;
  actorRole: UserRole;
  eventType: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  source?: string;
  correlationId?: string;
}): Promise<{ error: PostgrestError | null }> {
  const supabase = createClient();
  if (!supabase) return { error: null };

  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("project_events").insert({
    project_id: params.projectId,
    actor_id: params.actorId,
    actor_role: params.actorRole,
    event_type: params.eventType,
    entity_type: params.entityType || "project",
    entity_id: params.entityId || params.projectId,
    event_timestamp: nowIso,
    metadata: params.metadata || {},
    source: params.source || "web_application",
    correlation_id: params.correlationId || crypto.randomUUID(),
    created_at: nowIso,
  });

  if (error) {
    // Event writes are part of the audit trail — never let them fail silently.
    console.error(
      `[project_events] failed to record "${params.eventType}" for project ${params.projectId}:`,
      error
    );
  }
  return { error };
}

export function computeBehavioralMetricsFromEvents(
  events: ProjectEventRecord[],
  todayStr = ""
) {
  const total = events.length;
  const clientEvents = events.filter((e) => e.actor_role === "CLIENT").length;
  const freelancerEvents = events.filter(
    (e) => e.actor_role === "FREELANCER"
  ).length;
  const milestoneEvents = events.filter((e) =>
    e.event_type.startsWith("milestone_") || e.event_type === "revision_requested"
  ).length;

  const eventsToday = todayStr
    ? events.filter((e) => e.created_at.startsWith(todayStr)).length
    : 0;

  return {
    total,
    eventsToday,
    clientEvents,
    freelancerEvents,
    milestoneEvents,
  };
}
