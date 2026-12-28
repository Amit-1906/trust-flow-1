from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.digital_twin import DigitalTwinService
from app.services.orchestrator import IntelligenceOrchestrator

router = APIRouter()


class SimulateRequest(BaseModel):
    project: Dict[str, Any] = {}
    milestones: List[Dict[str, Any]] = []
    events: List[Dict[str, Any]] = []
    scenario: str
    parameter_value: float = 0.0


class OrchestrateRequest(BaseModel):
    trigger_event: Dict[str, Any]
    events: List[Dict[str, Any]] = []
    milestones: List[Dict[str, Any]] = []
    payment_records: List[Dict[str, Any]] = []
    scope: Dict[str, Any] = {}


class AssistantQueryRequest(BaseModel):
    query: str
    project: Optional[Dict[str, Any]] = None
    events: List[Dict[str, Any]] = []
    milestones: List[Dict[str, Any]] = []


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.post("/projects/{project_id}/digital-twin/simulate")
async def simulate_digital_twin(
    project_id: str,
    payload: SimulateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    project = {**payload.project, "id": project_id}
    try:
        return DigitalTwinService.simulate(
            project=project,
            milestones=payload.milestones,
            events=payload.events,
            scenario=payload.scenario,
            parameter_value=payload.parameter_value,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/projects/{project_id}/orchestrate")
async def orchestrate_project_event(
    project_id: str,
    payload: OrchestrateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return IntelligenceOrchestrator.process_project_event(
        project_id=project_id,
        trigger_event=payload.trigger_event,
        all_events=payload.events,
        milestones=payload.milestones,
        payment_records=payload.payment_records,
        scope=payload.scope,
    )


@router.post("/assistant/query")
async def query_assistant(
    payload: AssistantQueryRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return IntelligenceOrchestrator.answer_assistant_query(
        query=payload.query,
        project=payload.project,
        events=payload.events,
        milestones=payload.milestones,
    )
