from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import uuid4

ALLOWED_EVENT_TYPES = {
    # Project events
    "project_created",
    "project_updated",
    "project_started",
    "project_completed",
    "project_cancelled",
    # Milestone events
    "milestone_created",
    "milestone_started",
    "milestone_submitted",
    "milestone_approved",
    "milestone_rejected",
    "revision_requested",
    "milestone_deadline_changed",
    # Collaboration events
    "invitation_sent",
    "invitation_accepted",
    "invitation_rejected",
    "project_member_added",
    "project_member_removed",
    # Communication events
    "progress_update_posted",
    "clarification_requested",
    "clarification_answered",
    "client_response_recorded",
    "freelancer_response_recorded",
    # Financial events
    "payment_recorded",
    "payment_delayed",
    "payment_disputed",
    "budget_changed",
    # Scope events
    "scope_changed",
    "requirement_added",
    "requirement_removed",
    "deliverable_modified",
}


class ProjectEventService:
    """Centralized service for validating and building structured UTC project events."""

    @staticmethod
    def build_event(
        project_id: str,
        actor_id: str,
        actor_role: str,
        event_type: str,
        entity_type: str = "project",
        entity_id: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
        source: str = "web_application",
        correlation_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        if event_type not in ALLOWED_EVENT_TYPES:
            raise ValueError(f"Unsupported event_type: {event_type}")

        normalized_role = actor_role.upper()
        if normalized_role not in {"CLIENT", "FREELANCER"}:
            raise ValueError(f"Invalid actor_role: {actor_role}")

        now_utc = datetime.now(timezone.utc).isoformat()
        return {
            "project_id": project_id,
            "actor_id": actor_id,
            "actor_role": normalized_role,
            "event_type": event_type,
            "entity_type": entity_type,
            "entity_id": entity_id or project_id,
            "event_timestamp": now_utc,
            "metadata": metadata or {},
            "source": source,
            "correlation_id": correlation_id or str(uuid4()),
            "created_at": now_utc,
        }


def build_project_event(
    project_id: str,
    actor_id: str,
    actor_role: str,
    event_type: str,
    metadata: Dict[str, Any] | None = None,
) -> Dict[str, Any]:
    return ProjectEventService.build_event(
        project_id=project_id,
        actor_id=actor_id,
        actor_role=actor_role,
        event_type=event_type,
        metadata=metadata,
    )
