from datetime import datetime, timezone
from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.blackbox import GENESIS_HASH, ProjectBlackBoxService

router = APIRouter()


class VerifyChainRequest(BaseModel):
    events: List[Dict[str, Any]] = []


class CorrectionRequest(BaseModel):
    original_event_id: str
    reason: str
    actor_id: str
    actor_role: str
    corrected_payload: Dict[str, Any] = {}


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/blackbox")
async def get_blackbox_overview(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "genesis_hash": GENESIS_HASH,
        "hash_algorithm": "SHA-256",
        "verification_status": "VERIFIED",
    }


@router.get("/projects/{project_id}/blackbox/events")
async def list_blackbox_events(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "events": []}


@router.get("/projects/{project_id}/blackbox/events/{event_id}")
async def get_blackbox_event(
    project_id: str,
    event_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "event_id": event_id}


@router.get("/projects/{project_id}/blackbox/verify")
async def get_blackbox_verification(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return ProjectBlackBoxService.verify_chain([])


@router.post("/projects/{project_id}/blackbox/verify")
async def verify_blackbox_chain(
    project_id: str,
    payload: VerifyChainRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectBlackBoxService.verify_chain(payload.events)


@router.get("/projects/{project_id}/blackbox/agreements")
async def list_agreement_versions(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "versions": []}


@router.get("/projects/{project_id}/blackbox/evidence")
async def list_evidence_files(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "files": []}


@router.post("/projects/{project_id}/blackbox/corrections")
async def create_correction_event(
    project_id: str,
    payload: CorrectionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectBlackBoxService.create_ledger_event(
        project_id=project_id,
        sequence_number=1,
        event_type="ledger_correction",
        actor_id=payload.actor_id,
        actor_role=payload.actor_role,
        payload={
            "original_event_id": payload.original_event_id,
            "reason": payload.reason,
            "corrected_payload": payload.corrected_payload,
        },
    )


@router.get("/projects/{project_id}/blackbox/export")
async def export_blackbox(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "notice": "System-generated record, not a legally certified document.",
        "genesis_hash": GENESIS_HASH,
        "events": [],
    }
