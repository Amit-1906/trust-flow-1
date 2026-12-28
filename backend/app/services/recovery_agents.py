from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, TypedDict


class RecoveryState(TypedDict):
    project_id: str
    trigger_id: Optional[str]
    risk_category: str
    evidence: Dict[str, Any]
    investigation_results: Dict[str, Any]
    contract_results: Dict[str, Any]
    verification_results: Dict[str, Any]
    recovery_plan: Dict[str, Any]
    approval_status: str
    approved_actions: List[Dict[str, Any]]
    execution_results: List[Dict[str, Any]]
    outcome_status: str


FORBIDDEN_AUTONOMOUS_ACTIONS = {
    "transfer_money",
    "release_payment",
    "impose_penalty",
    "terminate_contract",
    "modify_legal_agreement",
    "delete_project_records",
}


class RecoveryOrchestrator:
    """
    5-Agent Recovery Orchestration Pipeline:
    Risk Investigation -> Contract Intelligence -> Work Verification ->
    Recovery Strategy -> Human Approval -> Recovery Execution.
    """

    @staticmethod
    def run_investigation(state: RecoveryState) -> RecoveryState:
        events = state["evidence"].get("events", [])
        milestones = state["evidence"].get("milestones", [])
        overdue = [m for m in milestones if m.get("status") == "Overdue"]

        state["investigation_results"] = {
            "agent": "RiskInvestigationAgent",
            "risk_category": state["risk_category"],
            "events_reviewed": len(events),
            "affected_milestones": [m.get("id") for m in overdue],
            "root_cause_hypothesis": (
                f"Activity or milestone cadence shifted under '{state['risk_category']}'."
            ),
            "verified_evidence": [f"{len(events)} project events analyzed"],
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
        return state

    @staticmethod
    def run_contract_analysis(state: RecoveryState) -> RecoveryState:
        scope = state["evidence"].get("scope", {})
        state["contract_results"] = {
            "agent": "ContractIntelligenceAgent",
            "original_scope_present": bool(scope),
            "revision_policy": scope.get("revision_policy", "Standard"),
            "potential_inconsistencies": [],
            "clarification_questions": [
                "Confirm whether current milestone deliverables align with the agreed scope."
            ],
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
        return state

    @staticmethod
    def run_work_verification(state: RecoveryState) -> RecoveryState:
        submissions = state["evidence"].get("submissions", [])
        state["verification_results"] = {
            "agent": "WorkVerificationAgent",
            "submissions_checked": len(submissions),
            "verified_items": [s.get("id") for s in submissions if s.get("status") == "Approved"],
            "unverified_items": [s.get("id") for s in submissions if s.get("status") != "Approved"],
            "verification_limitations": [
                "Screenshots or links alone do not prove runtime correctness without automated tests."
            ],
            "completed_at": datetime.now(timezone.utc).isoformat(),
        }
        return state

    @staticmethod
    def run_recovery_planning(state: RecoveryState) -> RecoveryState:
        actions = [
            {
                "action_id": "act-status-checkin",
                "action_type": "request_milestone_status",
                "description": "Send a structured milestone status & alignment check-in.",
                "reason": state["investigation_results"].get("root_cause_hypothesis", ""),
                "responsible_party": "SHARED",
                "risk_level": "MODERATE",
                "expected_effect": "Restore visibility into current blockers and timeline.",
                "requires_approval": True,
            },
            {
                "action_id": "act-schedule-review",
                "action_type": "schedule_review",
                "description": "Schedule a 15-minute scope & deliverable alignment review.",
                "reason": "Ensure both client and freelancer share identical acceptance criteria.",
                "responsible_party": "CLIENT",
                "risk_level": "LOW",
                "expected_effect": "Prevent unnecessary revision cycles.",
                "requires_approval": True,
            },
        ]
        state["recovery_plan"] = {
            "agent": "RecoveryStrategyAgent",
            "scenario": state["risk_category"],
            "proposed_actions": actions,
            "plan_status": "Pending Approval",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        state["approval_status"] = "Pending Approval"
        return state

    @staticmethod
    def execute_approved_action(action: Dict[str, Any], approval_status: str) -> Dict[str, Any]:
        if approval_status != "Approved":
            raise PermissionError("Explicit human approval is required before execution.")
        if action.get("action_type") in FORBIDDEN_AUTONOMOUS_ACTIONS:
            raise PermissionError("Irreversible financial or contractual actions are forbidden.")

        return {
            "action_id": action.get("action_id"),
            "action_type": action.get("action_type"),
            "execution_status": "completed",
            "executed_at": datetime.now(timezone.utc).isoformat(),
        }
