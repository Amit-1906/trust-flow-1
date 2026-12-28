from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


class ProjectRescueService:
    """
    Reconstructs project state, computes Rescue Readiness, and generates
    evidence-linked handover packages without exposing secrets.
    """

    @staticmethod
    def reconstruct_state(
        project: Dict[str, Any],
        milestones: List[Dict[str, Any]],
        events: List[Dict[str, Any]],
        evidence_files: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        evidence_files = evidence_files or []
        completed_ms = [m for m in milestones if m.get("status") == "Approved"]
        in_progress_ms = [
            m
            for m in milestones
            if m.get("status") in {"In Progress", "Submitted", "Under Review", "Revision Requested"}
        ]
        pending_ms = [
            m for m in milestones if m.get("status") in {"Not Started", "Overdue"}
        ]

        latest_event = events[0] if events else None

        return {
            "project_id": project.get("id"),
            "verified": {
                "completed_milestones": [m.get("title") for m in completed_ms],
                "evidence_file_count": len(evidence_files),
                "latest_verified_activity": latest_event.get("created_at") if latest_event else None,
            },
            "user_provided": {
                "objectives": (project.get("scope") or {}).get("objectives"),
                "deliverables": (project.get("scope") or {}).get("deliverables"),
            },
            "inferred": {
                "work_in_progress_count": len(in_progress_ms),
                "pending_work_count": len(pending_ms),
            },
            "missing": [
                field
                for field in ["objectives", "deliverables"]
                if not (project.get("scope") or {}).get(field)
            ],
        }

    @staticmethod
    def calculate_readiness(
        project: Dict[str, Any],
        milestones: List[Dict[str, Any]],
        events: List[Dict[str, Any]],
        evidence_files: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        evidence_files = evidence_files or []
        if not milestones and not events:
            return {
                "readiness_status": "Insufficient data",
                "readiness_score": None,
                "components": {},
                "missing_information": ["No milestones or project events recorded."],
            }

        scope = project.get("scope") or {}
        scope_score = 100.0 if scope.get("objectives") and scope.get("deliverables") else 40.0
        milestone_score = 100.0 if milestones else 0.0
        evidence_score = 100.0 if evidence_files else 25.0
        event_score = min(100.0, len(events) * 15.0)

        overall = round((scope_score + milestone_score + evidence_score + event_score) / 4.0, 1)

        return {
            "readiness_status": "Calculated",
            "readiness_score": overall,
            "components": {
                "scope_completeness": scope_score,
                "milestone_history": milestone_score,
                "evidence_availability": evidence_score,
                "activity_traceability": event_score,
            },
            "missing_information": [] if evidence_files else ["No evidence files attached yet."],
        }

    @staticmethod
    def generate_handover_package(
        project: Dict[str, Any],
        milestones: List[Dict[str, Any]],
        events: List[Dict[str, Any]],
        rescue_reason: str,
        evidence_files: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        state = ProjectRescueService.reconstruct_state(
            project, milestones, events, evidence_files
        )
        readiness = ProjectRescueService.calculate_readiness(
            project, milestones, events, evidence_files
        )

        return {
            "project_id": project.get("id"),
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "notice": "System-generated handover package. Verify access credentials separately via secure channels.",
            "readiness": readiness,
            "sections": {
                "A_project_summary": {
                    "project_name": project.get("title"),
                    "status": project.get("status"),
                    "rescue_reason": rescue_reason,
                    "last_verified_activity": state["verified"]["latest_verified_activity"],
                },
                "B_completed_work": {
                    "completed_milestones": state["verified"]["completed_milestones"],
                },
                "C_work_in_progress": {
                    "in_progress_count": state["inferred"]["work_in_progress_count"],
                },
                "D_pending_work": {
                    "pending_count": state["inferred"]["pending_work_count"],
                },
                "E_technical_handover": {
                    "environment_variable_names": [
                        "NEXT_PUBLIC_SUPABASE_URL",
                        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
                        "DATABASE_URL",
                    ],
                    "secret_values_included": False,
                },
                "F_commercial_record": {
                    "agreed_budget": project.get("budget"),
                    "currency": project.get("currency", "USD"),
                },
            },
        }
