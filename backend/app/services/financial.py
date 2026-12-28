import csv
import hashlib
import hmac
import io
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional
from uuid import uuid4

PAYMENT_STATUSES = {
    "DRAFT",
    "PENDING",
    "DUE",
    "OVERDUE",
    "PAYMENT_REPORTED",
    "PAYMENT_CONFIRMED",
    "DISPUTED",
    "CANCELLED",
    "REFUNDED",
}

ALLOWED_TRANSITIONS: Dict[str, set] = {
    "DRAFT": {"PENDING", "CANCELLED"},
    "PENDING": {"DUE", "OVERDUE", "PAYMENT_REPORTED", "DISPUTED", "CANCELLED"},
    "DUE": {"OVERDUE", "PAYMENT_REPORTED", "DISPUTED", "CANCELLED"},
    "OVERDUE": {"PAYMENT_REPORTED", "DISPUTED", "CANCELLED"},
    "PAYMENT_REPORTED": {"PAYMENT_CONFIRMED", "DISPUTED"},
    "PAYMENT_CONFIRMED": {"DISPUTED", "REFUNDED"},
    "DISPUTED": {"PAYMENT_CONFIRMED", "CANCELLED", "REFUNDED"},
    "CANCELLED": set(),
    "REFUNDED": set(),
}


def _to_decimal(val: Any) -> Decimal:
    return Decimal(str(val or "0")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class FinancialIntelligenceService:
    """
    Decimal-safe financial tracking, invoice generation, payment status
    management, and explainable payment risk monitoring.
    Note: Does not hold, transfer, or independently verify bank funds.
    """

    @staticmethod
    def calculate_project_financials(
        project: Dict[str, Any],
        milestones: List[Dict[str, Any]],
        obligations: List[Dict[str, Any]],
        invoices: Optional[List[Dict[str, Any]]] = None,
        today_str: Optional[str] = None,
    ) -> Dict[str, Any]:
        invoices = invoices or []
        today = today_str or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        currency = project.get("currency", "USD")

        agreed_budget = _to_decimal(project.get("budget", 0))
        recorded_milestone_total = sum(
            (_to_decimal(m.get("amount", 0)) for m in milestones),
            Decimal("0.00"),
        )
        total_obligations = sum(
            (
                _to_decimal(o.get("amount", 0))
                for o in obligations
                if o.get("status") != "CANCELLED"
            ),
            Decimal("0.00"),
        )
        paid_amount = sum(
            (
                _to_decimal(o.get("amount", 0))
                for o in obligations
                if o.get("status") == "PAYMENT_CONFIRMED"
            ),
            Decimal("0.00"),
        )
        overdue_amount = sum(
            (
                _to_decimal(o.get("amount", 0))
                for o in obligations
                if o.get("status") == "OVERDUE"
                or (
                    o.get("status") in {"PENDING", "DUE"}
                    and str(o.get("due_date", "")) < today
                )
            ),
            Decimal("0.00"),
        )
        pending_amount = max(Decimal("0.00"), total_obligations - paid_amount)
        invoiced_total = sum(
            (
                _to_decimal(inv.get("amount", 0))
                for inv in invoices
                if inv.get("status") != "CANCELLED"
            ),
            Decimal("0.00"),
        )

        return {
            "project_id": project.get("id"),
            "currency": currency,
            "agreed_budget": float(agreed_budget),
            "recorded_milestone_amounts": float(recorded_milestone_total),
            "total_invoiced": float(invoiced_total),
            "total_recorded_obligations": float(total_obligations),
            "paid_amount": float(paid_amount),
            "pending_amount": float(pending_amount),
            "overdue_amount": float(overdue_amount),
            "remaining_budget": float(max(Decimal("0.00"), agreed_budget - paid_amount)),
            "verification_notice": "Financial record ledger only; not an escrow or bank-verified balance.",
        }

    @staticmethod
    def build_invoice(
        project_id: str,
        project_currency: str,
        invoice_number: str,
        issuer_id: str,
        due_date: str,
        line_items: List[Dict[str, Any]],
        tax_rate_percent: float = 0.0,
        currency: Optional[str] = None,
        milestone_id: Optional[str] = None,
        recipient_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        inv_currency = (currency or project_currency).upper()
        if inv_currency != project_currency.upper():
            raise ValueError(
                f"Currency mismatch: invoice currency {inv_currency} must match project currency {project_currency}."
            )
        if not line_items:
            raise ValueError("Invoice must include at least one line item.")

        subtotal = Decimal("0.00")
        normalized_items: List[Dict[str, Any]] = []
        for item in line_items:
            qty = _to_decimal(item.get("quantity", 1))
            unit_price = _to_decimal(item.get("unit_price", 0))
            if qty <= 0 or unit_price < 0:
                raise ValueError("Line item quantity must be > 0 and unit_price >= 0.")
            line_total = (qty * unit_price).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            subtotal += line_total
            normalized_items.append(
                {
                    "description": str(item.get("description", "Deliverable")),
                    "quantity": float(qty),
                    "unit_price": float(unit_price),
                    "line_total": float(line_total),
                }
            )

        tax_rate = Decimal(str(tax_rate_percent))
        if tax_rate < 0:
            raise ValueError("Tax rate cannot be negative.")
        tax_amount = (subtotal * tax_rate / Decimal("100")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        total_amount = (subtotal + tax_amount).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

        return {
            "id": str(uuid4()),
            "project_id": project_id,
            "milestone_id": milestone_id,
            "invoice_number": invoice_number,
            "issuer_id": issuer_id,
            "recipient_id": recipient_id,
            "line_items": normalized_items,
            "subtotal": float(subtotal),
            "tax_details": {
                "tax_rate_percent": float(tax_rate),
                "tax_amount": float(tax_amount),
                "user_configured": True,
            },
            "amount": float(total_amount),
            "currency": inv_currency,
            "issue_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "due_date": due_date,
            "status": "ISSUED",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    @staticmethod
    def transition_payment_status(
        obligation: Dict[str, Any],
        target_status: str,
        actor_role: str,
        evidence_reference: Optional[str] = None,
    ) -> Dict[str, Any]:
        current = str(obligation.get("status", "PENDING")).upper()
        target = target_status.upper()

        if target not in PAYMENT_STATUSES:
            raise ValueError(f"Unsupported payment status: {target}")
        if target not in ALLOWED_TRANSITIONS.get(current, set()):
            raise ValueError(f"Invalid payment status transition: {current} -> {target}")
        if target == "PAYMENT_CONFIRMED" and not evidence_reference and actor_role.upper() != "CLIENT":
            raise ValueError("Payment confirmation requires supporting evidence or payer confirmation.")

        return {
            **obligation,
            "status": target,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

    @staticmethod
    def assess_payment_risk(
        obligations: List[Dict[str, Any]],
        today_str: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not obligations:
            return {
                "risk_status": "Insufficient data",
                "warnings": [],
                "reason": "No recorded payment obligations exist for this project.",
            }

        today = today_str or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        warnings: List[Dict[str, Any]] = []

        overdue = [
            o
            for o in obligations
            if o.get("status") == "OVERDUE"
            or (o.get("status") in {"PENDING", "DUE"} and str(o.get("due_date", "")) < today)
        ]
        disputed = [o for o in obligations if o.get("status") == "DISPUTED"]

        if overdue:
            warnings.append(
                {
                    "category": "OVERDUE_OBLIGATION",
                    "severity": "HIGH",
                    "message": f"{len(overdue)} recorded payment obligation(s) are past their due date.",
                    "evidence_ids": [o.get("id") for o in overdue],
                }
            )
        if disputed:
            warnings.append(
                {
                    "category": "PAYMENT_DISPUTE",
                    "severity": "HIGH",
                    "message": f"{len(disputed)} payment obligation(s) are currently disputed.",
                    "evidence_ids": [o.get("id") for o in disputed],
                }
            )

        return {
            "risk_status": "Evaluated",
            "warnings": warnings,
        }

    @staticmethod
    def verify_webhook_signature(
        payload_bytes: bytes,
        signature_header: str,
        webhook_secret: str,
    ) -> bool:
        if not webhook_secret or not signature_header:
            return False
        expected = hmac.new(
            webhook_secret.encode("utf-8"),
            payload_bytes,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature_header)

    @staticmethod
    def build_csv_report(
        project_id: str,
        currency: str,
        obligations: List[Dict[str, Any]],
    ) -> str:
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["project_id", "obligation_id", "amount", "currency", "due_date", "status"])
        for o in obligations:
            writer.writerow(
                [
                    project_id,
                    o.get("id", ""),
                    f"{_to_decimal(o.get('amount', 0)):.2f}",
                    o.get("currency", currency),
                    o.get("due_date", ""),
                    o.get("status", ""),
                ]
            )
        return output.getvalue()
