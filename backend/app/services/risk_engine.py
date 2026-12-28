from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

PROVISIONAL_MODEL_VERSION = "provisional-v1.0"


def _score_to_level(score: float) -> str:
    if score >= 75:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MODERATE"
    return "LOW"


class ProjectRiskEngine:
    """
    Centralized Predictive Failure Radar engine.
    Uses transparent rules-based provisional estimation when labelled
    historical outcome data is unavailable.
    """

    @staticmethod
    def evaluate_project(
        project_id: str,
        events: List[Dict[str, Any]],
        milestones: Optional[List[Dict[str, Any]]] = None,
        payment_records: Optional[List[Dict[str, Any]]] = None,
        as_of_timestamp: Optional[str] = None,
    ) -> Dict[str, Any]:
        # Prevent future-data leakage by filtering events <= as_of_timestamp
        if as_of_timestamp:
            filtered_events = [
                e
                for e in events
                if (e.get("event_timestamp") or e.get("created_at") or "") <= as_of_timestamp
            ]
        else:
            filtered_events = list(events)

        milestones = milestones or []
        payment_records = payment_records or []

        # 1. Freelancer Abandonment Risk
        inactivity_events = [
            e for e in filtered_events if e.get("event_type") == "freelancer_response_recorded"
        ]
        overdue_ms = [m for m in milestones if m.get("status") == "Overdue"]
        abandonment_score = min(
            100.0,
            len(overdue_ms) * 25.0 + (15.0 if len(filtered_events) == 0 else 0.0),
        )

        # 2. Deadline Failure Risk
        total_ms = len(milestones)
        approved_ms = sum(1 for m in milestones if m.get("status") == "Approved")
        revision_events = [
            e for e in filtered_events if e.get("event_type") == "revision_requested"
        ]
        deadline_score = min(
            100.0,
            len(overdue_ms) * 30.0
            + len(revision_events) * 10.0
            + (10.0 if total_ms > 0 and approved_ms == 0 else 0.0),
        )

        # 3. Client Payment Delay Risk
        delayed_payments = [
            e for e in filtered_events if e.get("event_type") == "payment_delayed"
        ]
        disputed_payments = [
            p for p in payment_records if p.get("payment_status") == "Disputed"
        ]
        payment_score = min(
            100.0,
            len(delayed_payments) * 30.0 + len(disputed_payments) * 35.0,
        )

        # 4. Project Dispute Risk
        scope_changes = [
            e
            for e in filtered_events
            if e.get("event_type")
            in {"scope_changed", "requirement_added", "requirement_removed"}
        ]
        dispute_score = min(
            100.0,
            len(revision_events) * 15.0
            + len(scope_changes) * 15.0
            + len(disputed_payments) * 30.0,
        )

        predictions = {
            "freelancer_abandonment": {
                "risk_score": round(abandonment_score, 1),
                "risk_level": _score_to_level(abandonment_score),
                "prediction_status": "PROVISIONAL",
                "confidence": None,
                "model_version": PROVISIONAL_MODEL_VERSION,
                "explanation": (
                    "Provisional estimate — not a validated ML prediction. "
                    f"Based on {len(overdue_ms)} overdue milestones and {len(inactivity_events)} response records."
                ),
            },
            "deadline_failure": {
                "risk_score": round(deadline_score, 1),
                "risk_level": _score_to_level(deadline_score),
                "prediction_status": "PROVISIONAL",
                "confidence": None,
                "model_version": PROVISIONAL_MODEL_VERSION,
                "explanation": (
                    "Provisional estimate — not a validated ML prediction. "
                    f"Based on {approved_ms}/{total_ms} approved milestones and {len(revision_events)} revision requests."
                ),
            },
            "client_payment_delay": {
                "risk_score": round(payment_score, 1),
                "risk_level": _score_to_level(payment_score),
                "prediction_status": "PROVISIONAL",
                "confidence": None,
                "model_version": PROVISIONAL_MODEL_VERSION,
                "explanation": (
                    "Provisional estimate — not a validated ML prediction. "
                    f"Based on {len(delayed_payments)} recorded payment delays and {len(disputed_payments)} disputed records."
                ),
            },
            "project_dispute": {
                "risk_score": round(dispute_score, 1),
                "risk_level": _score_to_level(dispute_score),
                "prediction_status": "PROVISIONAL",
                "confidence": None,
                "model_version": PROVISIONAL_MODEL_VERSION,
                "explanation": (
                    "Provisional estimate — not a validated ML prediction. "
                    f"Based on {len(scope_changes)} scope changes and {len(revision_events)} revision requests."
                ),
            },
        }

        warnings: List[Dict[str, Any]] = []
        now_utc = datetime.now(timezone.utc).isoformat()
        for category, pred in predictions.items():
            if pred["risk_score"] >= 25.0:
                warnings.append(
                    {
                        "project_id": project_id,
                        "category": category,
                        "risk_score": pred["risk_score"],
                        "severity": pred["risk_level"],
                        "prediction_status": "PROVISIONAL",
                        "model_version": PROVISIONAL_MODEL_VERSION,
                        "evidence": pred["explanation"],
                        "recommended_action": "Review recent project milestones and schedule a structured alignment check-in.",
                        "detected_at": now_utc,
                    }
                )

        return {
            "project_id": project_id,
            "predictions": predictions,
            "warnings": warnings,
            "predicted_at": now_utc,
        }
