from fastapi import APIRouter, Header, HTTPException
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.risk_engine import ProjectRiskEngine

router = APIRouter()


class RiskRecalculateRequest(BaseModel):
    events: List[Dict[str, Any]] = []
    milestones: List[Dict[str, Any]] = []
    payment_records: List[Dict[str, Any]] = []
    as_of_timestamp: Optional[str] = None


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/risk")
async def get_project_risk(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectRiskEngine.evaluate_project(project_id=project_id, events=[])


@router.get("/projects/{project_id}/risk/history")
async def get_project_risk_history(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "history": []}


@router.get("/projects/{project_id}/risk/explanations")
async def get_project_risk_explanations(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    res = ProjectRiskEngine.evaluate_project(project_id=project_id, events=[])
    return {"project_id": project_id, "explanations": res["predictions"]}


@router.get("/projects/{project_id}/risk/warnings")
async def get_project_risk_warnings(
    project_id: str,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {"project_id": project_id, "warnings": []}


@router.post("/projects/{project_id}/risk/recalculate")
async def recalculate_project_risk(
    project_id: str,
    payload: RiskRecalculateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return ProjectRiskEngine.evaluate_project(
        project_id=project_id,
        events=payload.events,
        milestones=payload.milestones,
        payment_records=payload.payment_records,
        as_of_timestamp=payload.as_of_timestamp,
    )


# Model Administration Endpoints
@router.get("/admin/models")
async def list_models(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {
        "models": [
            {
                "id": "provisional-v1.0",
                "model_name": "Provisional Rules-Based Estimator",
                "model_type": "rule_based",
                "training_status": "Active (No labelled dataset yet)",
            }
        ]
    }


@router.get("/admin/models/performance")
async def get_models_performance(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {
        "accuracy": "Not available",
        "precision": "Not available",
        "recall": "Not available",
        "f1_score": "Not available",
        "roc_auc": "Not available",
        "reason": "Labelled historical outcome dataset not yet available.",
    }


@router.post("/admin/models/train")
async def train_model(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    raise HTTPException(
        status_code=400,
        detail="Cannot train supervised ML model without labelled historical outcome data.",
    )


@router.get("/admin/models/{model_id}/status")
async def get_model_status(
    model_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"model_id": model_id, "status": "PROVISIONAL"}
