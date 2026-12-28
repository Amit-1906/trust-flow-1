from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.project_dna import ProjectDNAService

router = APIRouter()


class RecalculateRequest(BaseModel):
    events: List[Dict[str, Any]] = []
    planned_leave_dates: List[str] = []
    ignore_weekends: bool = True


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/dna")
async def get_project_dna(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectDNAService.analyze_project(project_id=project_id, events=[])


@router.get("/projects/{project_id}/dna/baseline")
async def get_project_dna_baseline(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    result = ProjectDNAService.analyze_project(project_id=project_id, events=[])
    return {
        "project_id": project_id,
        "dna_status": result["dna_status"],
        "dimensions": result["dimensions"],
    }


@router.get("/projects/{project_id}/dna/anomalies")
async def get_project_dna_anomalies(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "anomalies": []}


@router.get("/projects/{project_id}/dna/timeline")
async def get_project_dna_timeline(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "timeline": []}


@router.post("/projects/{project_id}/dna/recalculate")
async def recalculate_project_dna(
    project_id: str,
    payload: RecalculateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectDNAService.analyze_project(
        project_id=project_id,
        events=payload.events,
        planned_leave_dates=payload.planned_leave_dates,
        ignore_weekends=payload.ignore_weekends,
    )
