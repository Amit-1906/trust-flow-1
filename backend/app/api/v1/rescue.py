from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.rescue import ProjectRescueService

router = APIRouter()


class RescueInitiateRequest(BaseModel):
    rescue_reason: str


class ReconstructRequest(BaseModel):
    project: Dict[str, Any] = {}
    milestones: List[Dict[str, Any]] = []
    events: List[Dict[str, Any]] = []
    evidence_files: List[Dict[str, Any]] = []
    rescue_reason: str = "Manual rescue request"


class SharePackageRequest(BaseModel):
    recipient_id: str
    access_scope: List[str] = ["A_project_summary", "E_technical_handover"]


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/rescue")
async def get_project_rescue(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "cases": []}


@router.post("/projects/{project_id}/rescue/initiate")
async def initiate_rescue(
    project_id: str,
    payload: RescueInitiateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "rescue_reason": payload.rescue_reason,
        "case_status": "Initiated",
    }


@router.get("/rescue/cases/{case_id}")
async def get_rescue_case(
    case_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"case_id": case_id}


@router.post("/rescue/cases/{case_id}/reconstruct")
async def reconstruct_case(
    case_id: str,
    payload: ReconstructRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "case_id": case_id,
        "reconstructed_state": ProjectRescueService.reconstruct_state(
            payload.project, payload.milestones, payload.events, payload.evidence_files
        ),
        "readiness": ProjectRescueService.calculate_readiness(
            payload.project, payload.milestones, payload.events, payload.evidence_files
        ),
    }


@router.get("/rescue/cases/{case_id}/assets")
async def list_rescue_assets(
    case_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"case_id": case_id, "assets": []}


@router.post("/rescue/cases/{case_id}/generate-handover")
async def generate_handover(
    case_id: str,
    payload: ReconstructRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "case_id": case_id,
        "handover_package": ProjectRescueService.generate_handover_package(
            payload.project,
            payload.milestones,
            payload.events,
            payload.rescue_reason,
            payload.evidence_files,
        ),
    }


@router.get("/rescue/packages/{package_id}")
async def get_handover_package(
    package_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"package_id": package_id}


@router.post("/rescue/packages/{package_id}/approve")
async def approve_handover_package(
    package_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"package_id": package_id, "status": "Approved"}


@router.post("/rescue/packages/{package_id}/export")
async def export_handover_package(
    package_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"package_id": package_id, "format": "json"}


@router.post("/rescue/packages/{package_id}/share")
async def share_handover_package(
    package_id: str,
    payload: SharePackageRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "package_id": package_id,
        "recipient_id": payload.recipient_id,
        "access_scope": payload.access_scope,
    }


@router.post("/rescue/shares/{share_id}/revoke")
async def revoke_share(
    share_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"share_id": share_id, "status": "Revoked"}


@router.get("/rescue/analytics")
async def get_rescue_analytics(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"total_rescue_cases": 0, "packages_generated": 0}
