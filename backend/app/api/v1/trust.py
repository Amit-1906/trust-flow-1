from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from app.services.dual_trust import DualTrustService

router = APIRouter()


class TrustCalculationRequest(BaseModel):
    user_id: str
    role: str
    events: List[Dict[str, Any]] = []
    milestones: List[Dict[str, Any]] = []
    payment_records: List[Dict[str, Any]] = []
    planned_leave_dates: List[str] = []


class CorrectionCreateRequest(BaseModel):
    requester_id: str
    project_id: str
    correction_type: str
    description: str = Field(..., min_length=5)
    target_event_id: Optional[str] = None
    supporting_evidence: Dict[str, Any] = {}


class CorrectionRespondRequest(BaseModel):
    response_notes: str = Field(..., min_length=3)


class CorrectionReviewRequest(BaseModel):
    reviewer_id: str
    reviewer_role: str
    decision: str
    reason: str = Field(..., min_length=3)


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/trust/me")
async def get_my_trust_profile(
    role: str = "CLIENT",
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return DualTrustService.calculate_trust_profile(
        user_id="current-user",
        role=role,
        events=[],
    )


@router.get("/trust/profiles/{user_id}")
async def get_trust_profile(
    user_id: str,
    role: str = "FREELANCER",
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return DualTrustService.calculate_trust_profile(
        user_id=user_id,
        role=role,
        events=[],
    )


@router.post("/trust/profiles/calculate")
async def calculate_trust_profile_endpoint(
    payload: TrustCalculationRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return DualTrustService.calculate_trust_profile(
            user_id=payload.user_id,
            role=payload.role,
            events=payload.events,
            milestones=payload.milestones,
            payment_records=payload.payment_records,
            planned_leave_dates=payload.planned_leave_dates,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/trust/profiles/{user_id}/history")
async def get_trust_profile_history(
    user_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"user_id": user_id, "history": []}


@router.get("/trust/profiles/{user_id}/evidence")
async def get_trust_profile_evidence(
    user_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"user_id": user_id, "evidence": []}


@router.get("/projects/{project_id}/collaboration-health")
async def get_collaboration_health(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return DualTrustService.calculate_collaboration_health(
        project_id=project_id,
        events=[],
    )


@router.get("/projects/{project_id}/trust-comparison")
async def get_trust_comparison(
    project_id: str,
    client_id: str = "client",
    freelancer_id: str = "freelancer",
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return DualTrustService.compare_project_trust(
        project_id=project_id,
        client_id=client_id,
        freelancer_id=freelancer_id,
        events=[],
    )


@router.post("/trust/corrections")
async def submit_correction_request(
    payload: CorrectionCreateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return DualTrustService.create_correction_request(
        requester_id=payload.requester_id,
        project_id=payload.project_id,
        correction_type=payload.correction_type,
        description=payload.description,
        target_event_id=payload.target_event_id,
        supporting_evidence=payload.supporting_evidence,
    )


@router.get("/trust/corrections")
async def list_correction_requests(
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"corrections": []}


@router.get("/trust/corrections/{request_id}")
async def get_correction_request(
    request_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"request_id": request_id, "review_status": "SUBMITTED"}


@router.post("/trust/corrections/{request_id}/respond")
async def respond_to_correction(
    request_id: str,
    payload: CorrectionRespondRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "request_id": request_id,
        "response_notes": payload.response_notes,
        "review_status": "UNDER REVIEW",
    }


@router.post("/trust/corrections/{request_id}/review")
async def review_correction(
    request_id: str,
    payload: CorrectionReviewRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return DualTrustService.review_correction_request(
            correction={
                "id": request_id,
                "project_id": "project-ref",
                "target_event_id": None,
            },
            reviewer_id=payload.reviewer_id,
            reviewer_role=payload.reviewer_role,
            decision=payload.decision,
            reason=payload.reason,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
