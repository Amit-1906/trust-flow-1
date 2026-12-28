from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.recovery_agents import RecoveryOrchestrator, RecoveryState

router = APIRouter()


class InvestigateRequest(BaseModel):
    project_id: str
    risk_category: str = "deadline_failure"
    events: List[Dict[str, Any]] = []
    milestones: List[Dict[str, Any]] = []
    scope: Dict[str, Any] = {}
    submissions: List[Dict[str, Any]] = []


class ApprovalDecisionRequest(BaseModel):
    reason: Optional[str] = None


class ExecuteActionRequest(BaseModel):
    action_type: str
    approval_status: str = "Pending Approval"


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/recovery/cases")
async def list_recovery_cases(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"cases": []}


@router.get("/recovery/cases/{case_id}")
async def get_recovery_case(
    case_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"case_id": case_id}


@router.post("/recovery/cases/{case_id}/investigate")
async def investigate_case(
    case_id: str,
    payload: InvestigateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    state: RecoveryState = {
        "project_id": payload.project_id,
        "trigger_id": None,
        "risk_category": payload.risk_category,
        "evidence": {
            "events": payload.events,
            "milestones": payload.milestones,
            "scope": payload.scope,
            "submissions": payload.submissions,
        },
        "investigation_results": {},
        "contract_results": {},
        "verification_results": {},
        "recovery_plan": {},
        "approval_status": "Pending Approval",
        "approved_actions": [],
        "execution_results": [],
        "outcome_status": "Investigating",
    }
    state = RecoveryOrchestrator.run_investigation(state)
    state = RecoveryOrchestrator.run_contract_analysis(state)
    state = RecoveryOrchestrator.run_work_verification(state)
    state = RecoveryOrchestrator.run_recovery_planning(state)
    return {"case_id": case_id, "state": state}


@router.post("/recovery/cases/{case_id}/generate-plan")
async def generate_plan(
    case_id: str,
    payload: InvestigateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    state: RecoveryState = {
        "project_id": payload.project_id,
        "trigger_id": None,
        "risk_category": payload.risk_category,
        "evidence": {"events": payload.events, "milestones": payload.milestones},
        "investigation_results": {"root_cause_hypothesis": "Schedule or cadence drift."},
        "contract_results": {},
        "verification_results": {},
        "recovery_plan": {},
        "approval_status": "Pending Approval",
        "approved_actions": [],
        "execution_results": [],
        "outcome_status": "Plan Proposed",
    }
    state = RecoveryOrchestrator.run_recovery_planning(state)
    return {"case_id": case_id, "recovery_plan": state["recovery_plan"]}


@router.post("/recovery/plans/{plan_id}/approve")
async def approve_plan(
    plan_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"plan_id": plan_id, "plan_status": "Approved"}


@router.post("/recovery/plans/{plan_id}/reject")
async def reject_plan(
    plan_id: str,
    payload: ApprovalDecisionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"plan_id": plan_id, "plan_status": "Rejected", "reason": payload.reason}


@router.post("/recovery/plans/{plan_id}/request-changes")
async def request_plan_changes(
    plan_id: str,
    payload: ApprovalDecisionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "plan_id": plan_id,
        "plan_status": "Changes Requested",
        "reason": payload.reason,
    }


@router.post("/recovery/actions/{action_id}/execute")
async def execute_action(
    action_id: str,
    payload: ExecuteActionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return RecoveryOrchestrator.execute_approved_action(
            {"action_id": action_id, "action_type": payload.action_type},
            payload.approval_status,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))


@router.get("/recovery/history")
async def get_recovery_history(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"history": []}


@router.get("/recovery/analytics")
async def get_recovery_analytics(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {
        "investigations_initiated": 0,
        "plans_generated": 0,
        "plans_approved": 0,
        "actions_executed": 0,
    }
