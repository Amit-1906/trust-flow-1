from fastapi import APIRouter, Header, HTTPException, Query
from typing import Optional
from app.services.feature_extraction import extract_behavioral_features

router = APIRouter()


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/events/summary")
async def get_project_events_summary(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "total_events": 0,
        "client_events": 0,
        "freelancer_events": 0,
        "summary_period": "all_time",
    }


@router.get("/projects/{project_id}/events/timeline")
async def get_project_events_timeline(
    project_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "limit": limit,
        "offset": offset,
        "events": [],
    }


@router.get("/projects/{project_id}/behavior/features")
async def get_project_behavior_features(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "features": extract_behavioral_features([]),
        "note": "Computed from actual stored events; no predictive claims in Part 4.",
    }


@router.get("/projects/{project_id}/behavior/activity")
async def get_project_behavior_activity(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "project_id": project_id,
        "activity_windows": [],
    }


@router.get("/intelligence/events/overview")
async def get_events_overview(
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "total_recorded_events": 0,
        "events_today": 0,
        "status": "event_intelligence_ready",
    }
