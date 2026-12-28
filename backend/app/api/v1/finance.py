from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import PlainTextResponse
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from app.services.financial import FinancialIntelligenceService

router = APIRouter()


class InvoiceCreateRequest(BaseModel):
    invoice_number: str = Field(..., min_length=2)
    issuer_id: str
    project_currency: str = "USD"
    currency: Optional[str] = None
    due_date: str
    line_items: List[Dict[str, Any]]
    tax_rate_percent: float = 0.0
    milestone_id: Optional[str] = None
    recipient_id: Optional[str] = None


class PaymentActionRequest(BaseModel):
    actor_role: str = "FREELANCER"
    current_status: str = "PENDING"
    transaction_reference: Optional[str] = None
    evidence_reference: Optional[str] = None
    dispute_reason: Optional[str] = None


def _require_auth(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return authorization.replace("Bearer ", "", 1)


@router.get("/projects/{project_id}/finance")
async def get_project_finance(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return FinancialIntelligenceService.calculate_project_financials(
        project={"id": project_id, "budget": 0, "currency": "USD"},
        milestones=[],
        obligations=[],
        invoices=[],
    )


@router.get("/projects/{project_id}/finance/obligations")
async def list_project_obligations(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "obligations": []}


@router.get("/projects/{project_id}/finance/invoices")
async def list_project_invoices(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"project_id": project_id, "invoices": []}


@router.post("/projects/{project_id}/finance/invoices")
async def create_project_invoice(
    project_id: str,
    payload: InvoiceCreateRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return FinancialIntelligenceService.build_invoice(
            project_id=project_id,
            project_currency=payload.project_currency,
            invoice_number=payload.invoice_number,
            issuer_id=payload.issuer_id,
            due_date=payload.due_date,
            line_items=payload.line_items,
            tax_rate_percent=payload.tax_rate_percent,
            currency=payload.currency,
            milestone_id=payload.milestone_id,
            recipient_id=payload.recipient_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/finance/invoices/{invoice_id}")
async def get_invoice(
    invoice_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {"invoice_id": invoice_id}


@router.get("/finance/invoices/{invoice_id}/download")
async def download_invoice(
    invoice_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return {
        "invoice_id": invoice_id,
        "format": "json",
        "notice": "System-generated invoice record.",
    }


@router.post("/finance/payments/{payment_id}/evidence")
async def upload_payment_evidence(
    payment_id: str,
    payload: PaymentActionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    return {
        "payment_record_id": payment_id,
        "transaction_reference": payload.transaction_reference,
        "verification_status": "EVIDENCE_UPLOADED",
    }


@router.post("/finance/payments/{payment_id}/report")
async def report_payment(
    payment_id: str,
    payload: PaymentActionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return FinancialIntelligenceService.transition_payment_status(
            {"id": payment_id, "status": payload.current_status},
            "PAYMENT_REPORTED",
            payload.actor_role,
            payload.evidence_reference,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/finance/payments/{payment_id}/confirm")
async def confirm_payment(
    payment_id: str,
    payload: PaymentActionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        return FinancialIntelligenceService.transition_payment_status(
            {"id": payment_id, "status": payload.current_status},
            "PAYMENT_CONFIRMED",
            payload.actor_role,
            payload.evidence_reference,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/finance/payments/{payment_id}/dispute")
async def dispute_payment(
    payment_id: str,
    payload: PaymentActionRequest,
    authorization: Optional[str] = Header(default=None),
):
    _require_auth(authorization)
    try:
        updated = FinancialIntelligenceService.transition_payment_status(
            {"id": payment_id, "status": payload.current_status},
            "DISPUTED",
            payload.actor_role,
            payload.evidence_reference,
        )
        return {**updated, "dispute_reason": payload.dispute_reason}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/finance/disputes")
async def list_disputes(authorization: Optional[str] = Header(default=None)):
    _require_auth(authorization)
    return {"disputes": []}


@router.get("/projects/{project_id}/finance/reports", response_class=PlainTextResponse)
async def export_financial_report(
    project_id: str, authorization: Optional[str] = Header(default=None)
):
    _require_auth(authorization)
    return FinancialIntelligenceService.build_csv_report(
        project_id=project_id, currency="USD", obligations=[]
    )
