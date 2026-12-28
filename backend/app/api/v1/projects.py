from fastapi import APIRouter, HTTPException, Header
from typing import Optional
from app.schemas.projects import (
    InvitationAction,
    InvitationCreate,
    MilestoneCreate,
    ProjectCreate,
    ProjectUpdate,
    RevisionRequest,
    SubmissionCreate,
)

router = APIRouter()


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.post("/projects")
async def create_project(
    payload: ProjectCreate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    if payload.expected_end_date < payload.start_date:
        raise HTTPException(
            status_code=400, detail="expected_end_date must be >= start_date"
        )
    allocated = sum(m.amount for m in payload.milestones)
    if allocated > payload.budget:
        raise HTTPException(
            status_code=400,
            detail="Allocated milestone amounts cannot exceed project budget",
        )
    return {"status": "validated", "project": payload.model_dump()}


@router.get("/projects")
async def list_projects(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"items": [], "note": "Backed by Supabase RLS in frontend"}


@router.get("/projects/{project_id}")
async def get_project(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id}


@router.patch("/projects/{project_id}")
async def update_project(
    project_id: str,
    payload: ProjectUpdate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "updated": payload.model_dump(exclude_none=True)}


@router.post("/projects/{project_id}/invitations")
async def create_invitation(
    project_id: str,
    payload: InvitationCreate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "invitation": payload.model_dump()}


@router.get("/invitations")
async def list_invitations(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"items": []}


@router.patch("/invitations/{invitation_id}")
async def respond_invitation(
    invitation_id: str,
    payload: InvitationAction,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    if payload.status not in {"Accepted", "Rejected", "Cancelled"}:
        raise HTTPException(status_code=400, detail="Invalid invitation status")
    return {"invitation_id": invitation_id, "status": payload.status}


@router.post("/projects/{project_id}/milestones")
async def create_milestone(
    project_id: str,
    payload: MilestoneCreate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "milestone": payload.model_dump()}


@router.get("/projects/{project_id}/milestones")
async def list_milestones(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "items": []}


@router.patch("/milestones/{milestone_id}")
async def update_milestone(
    milestone_id: str,
    payload: MilestoneCreate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"milestone_id": milestone_id, "milestone": payload.model_dump()}


@router.post("/milestones/{milestone_id}/submissions")
async def submit_milestone(
    milestone_id: str,
    payload: SubmissionCreate,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"milestone_id": milestone_id, "submission": payload.model_dump()}


@router.post("/milestones/{milestone_id}/approve")
async def approve_milestone(
    milestone_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"milestone_id": milestone_id, "status": "Approved"}


@router.post("/milestones/{milestone_id}/request-revision")
async def request_revision(
    milestone_id: str,
    payload: RevisionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "milestone_id": milestone_id,
        "status": "Revision Requested",
        "feedback": payload.feedback,
    }


@router.get("/projects/{project_id}/events")
async def list_project_events(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "events": []}


@router.get("/projects/{project_id}/financials")
async def get_project_financials(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "currency": "USD"}
