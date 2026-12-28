from datetime import date
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class MilestoneCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = ""
    deliverables: str = ""
    amount: float = Field(..., ge=0)
    deadline: date
    priority: str = "Medium"


class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=10)
    category: str
    project_type: str = "Fixed Scope"
    required_skills: List[str] = []
    visibility: str = "Private"
    scope: Dict[str, Any] = {}
    budget: float = Field(..., ge=0)
    currency: str = "USD"
    payment_structure: str = "Milestone-based"
    start_date: date
    expected_end_date: date
    priority: str = "Medium"
    milestones: List[MilestoneCreate] = []


class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    scope: Optional[Dict[str, Any]] = None
    status: Optional[str] = None
    expected_end_date: Optional[date] = None


class InvitationCreate(BaseModel):
    recipient_id: str
    invitation_message: Optional[str] = None


class InvitationAction(BaseModel):
    status: str  # Accepted, Rejected, Cancelled


class SubmissionCreate(BaseModel):
    description: str = Field(..., min_length=5)
    evidence_urls: List[str] = []


class RevisionRequest(BaseModel):
    feedback: str = Field(..., min_length=5)
