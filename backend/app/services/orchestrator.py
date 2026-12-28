from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.services.blackbox import GENESIS_HASH, ProjectBlackBoxService
from app.services.project_dna import ProjectDNAService
from app.services.recovery_agents import RecoveryOrchestrator, RecoveryState
from app.services.risk_engine import ProjectRiskEngine


class IntelligenceOrchestrator:
    """
    Central event-driven AI orchestrator connecting:
    Event -> Project DNA -> Failure Radar -> Recovery Agents -> Black Box.
    """

    @staticmethod
    def process_project_event(
        project_id: str,
        trigger_event: Dict[str, Any],
        all_events: List[Dict[str, Any]],
        milestones: Optional[List[Dict[str, Any]]] = None,
        payment_records: Optional[List[Dict[str, Any]]] = None,
        scope: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        milestones = milestones or []
        payment_records = payment_records or []
        scope = scope or {}

        # 1. Project DNA
        dna_result = ProjectDNAService.analyze_project(
            project_id=project_id,
            events=all_events,
        )

        # 2. Predictive Failure Radar
        risk_result = ProjectRiskEngine.evaluate_project(
            project_id=project_id,
            events=all_events,
            milestones=milestones,
            payment_records=payment_records,
        )

        # 3. Trigger Recovery Investigation if any warning is generated
        recovery_state: Optional[RecoveryState] = None
        if risk_result["warnings"]:
            top_warning = risk_result["warnings"][0]
            state: RecoveryState = {
                "project_id": project_id,
                "trigger_id": None,
                "risk_category": top_warning["category"],
                "evidence": {
                    "events": all_events,
                    "milestones": milestones,
                    "scope": scope,
                    "submissions": [],
                },
                "investigation_results": {},
                "contract_results": {},
                "verification_results": {},
                "recovery_plan": {},
                "approval_status": "Pending Approval",
                "approved_actions": [],
                "execution_results": [],
                "outcome_status": "Plan Proposed",
            }
            state = RecoveryOrchestrator.run_investigation(state)
            state = RecoveryOrchestrator.run_contract_analysis(state)
            state = RecoveryOrchestrator.run_work_verification(state)
            recovery_state = RecoveryOrchestrator.run_recovery_planning(state)

        # 4. Append-only Black Box checkpoint
        blackbox_event = ProjectBlackBoxService.create_ledger_event(
            project_id=project_id,
            sequence_number=len(all_events) if all_events else 1,
            event_type=f"orchestrated_{trigger_event.get('event_type', 'event')}",
            actor_id=str(trigger_event.get("actor_id", "system")),
            actor_role=str(trigger_event.get("actor_role", "CLIENT")),
            payload={
                "dna_status": dna_result["dna_status"],
                "warnings_count": len(risk_result["warnings"]),
                "recovery_triggered": recovery_state is not None,
            },
            previous_hash=GENESIS_HASH,
        )

        return {
            "project_id": project_id,
            "orchestrated_at": datetime.now(timezone.utc).isoformat(),
            "dna": dna_result,
            "risk": risk_result,
            "recovery": recovery_state,
            "blackbox_checkpoint": blackbox_event,
        }

    @staticmethod
    def answer_assistant_query(
        query: str,
        project: Optional[Dict[str, Any]],
        events: List[Dict[str, Any]],
        milestones: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """
        Deterministic, evidence-grounded AI Assistant fallback.
        Never exposes unauthorized data or executes mutating actions without approval.
        """
        q = query.lower().strip()
        if not project:
            return {
                "answer": "Please select an authorized project so I can analyze its recorded events, Project DNA, and milestones.",
                "evidence_count": 0,
                "is_estimate": False,
            }

        pid = str(project.get("id", ""))
        dna = ProjectDNAService.analyze_project(pid, events)
        risk = ProjectRiskEngine.evaluate_project(pid, events, milestones)
        overdue = [m for m in milestones if m.get("status") == "Overdue"]

        if "dna" in q or "changed" in q:
            return {
                "answer": (
                    f"Project DNA status for '{project.get('title')}' is '{dna['dna_status']}' "
                    f"with {dna['events_analyzed']} event(s) analyzed and {len(dna['anomalies'])} detected deviation(s)."
                ),
                "evidence_count": dna["events_analyzed"],
                "is_estimate": True,
            }
        if "risk" in q or "delay" in q or "block" in q:
            warnings = risk["warnings"]
            if not warnings:
                return {
                    "answer": f"No elevated provisional risk warnings are currently active for '{project.get('title')}' based on {len(events)} recorded event(s).",
                    "evidence_count": len(events),
                    "is_estimate": True,
                }
            return {
                "answer": f"Provisional warning: {warnings[0]['evidence']} Recommended action: {warnings[0]['recommended_action']}",
                "evidence_count": len(events),
                "is_estimate": True,
            }
        if "next" in q or "recovery" in q:
            if overdue:
                return {
                    "answer": f"{len(overdue)} milestone(s) are overdue. Recommended next step: initiate a structured status check-in in the Autonomous Recovery Center (requires human approval).",
                    "evidence_count": len(overdue),
                    "is_estimate": True,
                }
            return {
                "answer": f"Project '{project.get('title')}' has {len(milestones)} milestone(s) and {len(events)} recorded event(s). Continue tracking milestone submissions and approvals.",
                "evidence_count": len(events),
                "is_estimate": False,
            }

        return {
            "answer": (
                f"Summary for '{project.get('title')}': {len(events)} recorded event(s), "
                f"{len(milestones)} milestone(s), DNA status '{dna['dna_status']}', "
                f"and {len(risk['warnings'])} provisional risk warning(s)."
            ),
            "evidence_count": len(events),
            "is_estimate": True,
        }
