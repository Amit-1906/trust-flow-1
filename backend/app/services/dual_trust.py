from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import uuid4

from app.services.blackbox import ProjectBlackBoxService

CALCULATION_VERSION = "trust-v1.0"
MIN_EVENTS_FOR_LIMITED = 3
MIN_EVENTS_FOR_SUFFICIENT = 8

FREELANCER_DIMENSIONS = [
    "DELIVERY_RELIABILITY",
    "COMMUNICATION_CONSISTENCY",
    "AGREEMENT_CLARITY",
    "COLLABORATION_PARTICIPATION",
    "DISPUTE_RESOLUTION_COOPERATION",
    "EVIDENCE_COMPLETENESS",
]

CLIENT_DIMENSIONS = [
    "APPROVAL_RESPONSIVENESS",
    "PAYMENT_RECORD_RELIABILITY",
    "COMMUNICATION_CONSISTENCY",
    "AGREEMENT_CLARITY",
    "COLLABORATION_PARTICIPATION",
    "DISPUTE_RESOLUTION_COOPERATION",
]

DEFAULT_WEIGHTS: Dict[str, float] = {
    "DELIVERY_RELIABILITY": 0.25,
    "APPROVAL_RESPONSIVENESS": 0.25,
    "PAYMENT_RECORD_RELIABILITY": 0.20,
    "COMMUNICATION_CONSISTENCY": 0.20,
    "AGREEMENT_CLARITY": 0.15,
    "COLLABORATION_PARTICIPATION": 0.15,
    "DISPUTE_RESOLUTION_COOPERATION": 0.15,
    "EVIDENCE_COMPLETENESS": 0.10,
}

CORRECTION_STATUSES = {
    "SUBMITTED",
    "UNDER REVIEW",
    "MORE INFORMATION REQUIRED",
    "ACCEPTED",
    "REJECTED",
    "RESOLVED",
}


def _determine_profile_status(evidence_count: int, under_review: bool = False) -> str:
    if under_review:
        return "UNDER REVIEW"
    if evidence_count < MIN_EVENTS_FOR_LIMITED:
        return "BUILDING TRUST PROFILE"
    if evidence_count < MIN_EVENTS_FOR_SUFFICIENT:
        return "LIMITED EVIDENCE"
    return "SUFFICIENT EVIDENCE"


def _build_dimension_metric(
    dimension: str,
    observed_value: Optional[float],
    evidence_count: int,
    applicable_obligations: int,
    measurement_period: str,
    scoring_method: str,
    now_utc: str,
) -> Dict[str, Any]:
    coverage = (
        round(min(1.0, evidence_count / max(1, applicable_obligations)), 2)
        if applicable_obligations > 0
        else 0.0
    )
    sufficiency = (
        "SUFFICIENT"
        if evidence_count >= 3
        else ("LIMITED" if evidence_count > 0 else "INSUFFICIENT")
    )
    return {
        "dimension": dimension,
        "observed_value": round(observed_value, 1)
        if (observed_value is not None and evidence_count > 0)
        else None,
        "evidence_count": evidence_count,
        "measurement_period": measurement_period,
        "applicable_obligations": applicable_obligations,
        "data_coverage": coverage,
        "scoring_method": scoring_method,
        "evidence_sufficiency": sufficiency,
        "last_updated": now_utc,
    }


class DualTrustService:
    """
    Evidence-based Dual Trust Analytics Engine.
    Evaluates Client and Freelancer accountability separately using only
    authorized, recorded project events and verified obligations.
    """

    @staticmethod
    def calculate_trust_profile(
        user_id: str,
        role: str,
        events: List[Dict[str, Any]],
        milestones: Optional[List[Dict[str, Any]]] = None,
        payment_records: Optional[List[Dict[str, Any]]] = None,
        weights: Optional[Dict[str, float]] = None,
        measurement_period: str = "all_time",
        under_review: bool = False,
        planned_leave_dates: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        normalized_role = role.upper()
        if normalized_role not in {"CLIENT", "FREELANCER"}:
            raise ValueError(f"Unsupported role: {role}")

        milestones = milestones or []
        payment_records = payment_records or []
        planned_leave_set = set(planned_leave_dates or [])
        active_weights = {**DEFAULT_WEIGHTS, **(weights or {})}
        now_utc = datetime.now(timezone.utc).isoformat()

        # Filter out unverified allegations or events during planned leave
        authorized_events = [
            e
            for e in events
            if not e.get("is_unverified_allegation", False)
            and str(e.get("event_timestamp") or e.get("created_at") or "")[:10]
            not in planned_leave_set
        ]

        role_events = [
            e
            for e in authorized_events
            if str(e.get("actor_role", "")).upper() == normalized_role
        ]
        total_evidence = len(role_events)
        profile_status = _determine_profile_status(total_evidence, under_review)

        dimensions: Dict[str, Any] = {}

        if normalized_role == "FREELANCER":
            submitted = [
                e for e in role_events if e.get("event_type") == "milestone_submitted"
            ]
            approved_ms = [m for m in milestones if m.get("status") == "Approved"]
            overdue_ms = [m for m in milestones if m.get("status") == "Overdue"]
            updates = [
                e
                for e in role_events
                if e.get("event_type")
                in {"progress_update_posted", "freelancer_response_recorded", "clarification_answered"}
            ]
            evidence_events = [
                e
                for e in submitted
                if (e.get("metadata") or {}).get("evidence_count", 1) > 0
            ]
            coop_events = [
                e
                for e in role_events
                if e.get("event_type") in {"invitation_accepted", "clarification_answered"}
            ]

            delivery_val = (
                max(0.0, min(100.0, (len(approved_ms) / max(1, len(milestones))) * 100.0 - len(overdue_ms) * 15.0))
                if milestones and (submitted or approved_ms)
                else None
            )
            comm_val = min(100.0, 75.0 + len(updates) * 5.0) if updates else None
            clarity_val = min(100.0, 85.0) if role_events else None
            collab_val = min(100.0, 70.0 + len(role_events) * 4.0) if role_events else None
            dispute_val = min(100.0, 80.0 + len(coop_events) * 5.0) if coop_events else None
            evid_val = (
                round((len(evidence_events) / max(1, len(submitted))) * 100.0, 1)
                if submitted
                else None
            )

            dimensions["DELIVERY_RELIABILITY"] = _build_dimension_metric(
                "DELIVERY_RELIABILITY", delivery_val, len(submitted) + len(approved_ms), max(1, len(milestones)), measurement_period, "milestone_completion_ratio", now_utc
            )
            dimensions["COMMUNICATION_CONSISTENCY"] = _build_dimension_metric(
                "COMMUNICATION_CONSISTENCY", comm_val, len(updates), max(1, len(milestones)), measurement_period, "schedule_aware_update_cadence", now_utc
            )
            dimensions["AGREEMENT_CLARITY"] = _build_dimension_metric(
                "AGREEMENT_CLARITY", clarity_val, len(role_events), max(1, len(milestones)), measurement_period, "scope_alignment_check", now_utc
            )
            dimensions["COLLABORATION_PARTICIPATION"] = _build_dimension_metric(
                "COLLABORATION_PARTICIPATION", collab_val, len(role_events), 5, measurement_period, "authorized_event_participation", now_utc
            )
            dimensions["DISPUTE_RESOLUTION_COOPERATION"] = _build_dimension_metric(
                "DISPUTE_RESOLUTION_COOPERATION", dispute_val, len(coop_events), 2, measurement_period, "clarification_and_recovery_cooperation", now_utc
            )
            dimensions["EVIDENCE_COMPLETENESS"] = _build_dimension_metric(
                "EVIDENCE_COMPLETENESS", evid_val, len(evidence_events), max(1, len(submitted)), measurement_period, "submission_evidence_ratio", now_utc
            )

        else:  # CLIENT
            approvals = [
                e for e in role_events if e.get("event_type") == "milestone_approved"
            ]
            revisions = [
                e for e in role_events if e.get("event_type") == "revision_requested"
            ]
            scope_changes = [
                e
                for e in role_events
                if e.get("event_type") in {"scope_changed", "requirement_added", "requirement_removed"}
            ]
            comm_events = [
                e
                for e in role_events
                if e.get("event_type") in {"client_response_recorded", "clarification_answered"}
            ]
            recorded_pays = [
                p for p in payment_records if p.get("payment_status") == "Payment Recorded"
            ]
            delayed_pay_events = [
                e for e in authorized_events if e.get("event_type") == "payment_delayed"
            ]

            approval_val = (
                max(0.0, min(100.0, 90.0 - len(revisions) * 5.0))
                if approvals or revisions
                else None
            )
            # Missing payment records must NOT penalize; only evaluate if obligations exist
            payment_val = (
                max(0.0, min(100.0, (len(recorded_pays) / max(1, len(payment_records))) * 100.0 - len(delayed_pay_events) * 15.0))
                if payment_records
                else None
            )
            comm_val = min(100.0, 75.0 + len(comm_events) * 5.0) if comm_events else None
            clarity_val = (
                max(40.0, 95.0 - len(scope_changes) * 10.0)
                if role_events
                else None
            )
            collab_val = min(100.0, 70.0 + len(role_events) * 4.0) if role_events else None
            dispute_val = min(100.0, 85.0) if approvals else None

            dimensions["APPROVAL_RESPONSIVENESS"] = _build_dimension_metric(
                "APPROVAL_RESPONSIVENESS", approval_val, len(approvals) + len(revisions), max(1, len(milestones)), measurement_period, "milestone_review_responsiveness", now_utc
            )
            dimensions["PAYMENT_RECORD_RELIABILITY"] = _build_dimension_metric(
                "PAYMENT_RECORD_RELIABILITY", payment_val, len(recorded_pays), len(payment_records), measurement_period, "recorded_payment_fulfillment", now_utc
            )
            dimensions["COMMUNICATION_CONSISTENCY"] = _build_dimension_metric(
                "COMMUNICATION_CONSISTENCY", comm_val, len(comm_events), max(1, len(milestones)), measurement_period, "schedule_aware_response_cadence", now_utc
            )
            dimensions["AGREEMENT_CLARITY"] = _build_dimension_metric(
                "AGREEMENT_CLARITY", clarity_val, len(role_events), max(1, len(milestones)), measurement_period, "scope_stability_index", now_utc
            )
            dimensions["COLLABORATION_PARTICIPATION"] = _build_dimension_metric(
                "COLLABORATION_PARTICIPATION", collab_val, len(role_events), 5, measurement_period, "authorized_event_participation", now_utc
            )
            dimensions["DISPUTE_RESOLUTION_COOPERATION"] = _build_dimension_metric(
                "DISPUTE_RESOLUTION_COOPERATION", dispute_val, len(approvals), 2, measurement_period, "resolution_cooperation", now_utc
            )

        # Compute overall weighted score ONLY when evidence is sufficient or limited
        weighted_sum = 0.0
        weight_total = 0.0
        for dim_name, dim_data in dimensions.items():
            val = dim_data.get("observed_value")
            if val is not None:
                w = active_weights.get(dim_name, 0.1)
                weighted_sum += val * w
                weight_total += w

        overall_score = (
            round(weighted_sum / weight_total, 1)
            if (weight_total > 0 and profile_status in {"LIMITED EVIDENCE", "SUFFICIENT EVIDENCE"})
            else None
        )
        evidence_coverage = round(min(1.0, total_evidence / float(MIN_EVENTS_FOR_SUFFICIENT)), 2)

        return {
            "user_id": user_id,
            "role": normalized_role,
            "profile_status": profile_status,
            "overall_indicator": overall_score,
            "evidence_coverage": evidence_coverage,
            "total_evidence_events": total_evidence,
            "dimensions": dimensions,
            "applicable_dimensions": CLIENT_DIMENSIONS if normalized_role == "CLIENT" else FREELANCER_DIMENSIONS,
            "calculation_version": CALCULATION_VERSION,
            "last_calculated_at": now_utc,
            "disclaimer": "Evidence-based operational indicator; not a moral judgment or general credibility rating.",
        }

    @staticmethod
    def calculate_collaboration_health(
        project_id: str,
        events: List[Dict[str, Any]],
        milestones: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        milestones = milestones or []
        now_utc = datetime.now(timezone.utc).isoformat()
        if len(events) < MIN_EVENTS_FOR_LIMITED:
            return {
                "project_id": project_id,
                "health_status": "BUILDING",
                "evidence_coverage": round(len(events) / float(MIN_EVENTS_FOR_SUFFICIENT), 2),
                "positive_indicators": [],
                "areas_needing_attention": [],
                "recommended_improvements": [
                    "Record milestone updates and review actions to build collaboration health."
                ],
                "calculated_at": now_utc,
            }

        client_count = sum(1 for e in events if str(e.get("actor_role")).upper() == "CLIENT")
        freelancer_count = sum(1 for e in events if str(e.get("actor_role")).upper() == "FREELANCER")
        approved_ms = sum(1 for m in milestones if m.get("status") == "Approved")
        overdue_ms = sum(1 for m in milestones if m.get("status") == "Overdue")
        scope_changes = sum(
            1
            for e in events
            if e.get("event_type") in {"scope_changed", "requirement_added", "requirement_removed"}
        )

        positive: List[str] = []
        attention: List[str] = []
        recommendations: List[str] = []

        if client_count > 0 and freelancer_count > 0:
            positive.append("Both client and freelancer have recorded active participation.")
        else:
            attention.append("Participation is currently one-sided in recorded project events.")
            recommendations.append("Encourage structured status check-ins from both parties.")

        if approved_ms > 0:
            positive.append(f"{approved_ms} milestone(s) verified and approved.")
        if overdue_ms > 0:
            attention.append(f"{overdue_ms} milestone(s) are currently marked overdue.")
            recommendations.append("Review blocked deliverables and recalibrate milestone dates if needed.")
        if scope_changes >= 2:
            attention.append(f"{scope_changes} scope modifications recorded.")
            recommendations.append("Confirm updated acceptance criteria in writing.")

        status = "HEALTHY"
        if overdue_ms > 0 or scope_changes >= 3:
            status = "AT_RISK"
        elif attention:
            status = "ATTENTION_NEEDED"

        return {
            "project_id": project_id,
            "health_status": status,
            "dimension_metrics": {
                "client_events": client_count,
                "freelancer_events": freelancer_count,
                "approved_milestones": approved_ms,
                "overdue_milestones": overdue_ms,
                "scope_changes": scope_changes,
            },
            "evidence_coverage": round(min(1.0, len(events) / float(MIN_EVENTS_FOR_SUFFICIENT)), 2),
            "positive_indicators": positive,
            "areas_needing_attention": attention,
            "recommended_improvements": recommendations,
            "calculated_at": now_utc,
        }

    @staticmethod
    def compare_project_trust(
        project_id: str,
        client_id: str,
        freelancer_id: str,
        events: List[Dict[str, Any]],
        milestones: Optional[List[Dict[str, Any]]] = None,
        payment_records: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        client_profile = DualTrustService.calculate_trust_profile(
            user_id=client_id,
            role="CLIENT",
            events=events,
            milestones=milestones,
            payment_records=payment_records,
        )
        freelancer_profile = DualTrustService.calculate_trust_profile(
            user_id=freelancer_id,
            role="FREELANCER",
            events=events,
            milestones=milestones,
            payment_records=payment_records,
        )
        return {
            "project_id": project_id,
            "client_profile": client_profile,
            "freelancer_profile": freelancer_profile,
            "fair_comparison_pairs": [
                {
                    "label": "Submission Consistency vs. Approval Responsiveness",
                    "freelancer_metric": freelancer_profile["dimensions"]["DELIVERY_RELIABILITY"],
                    "client_metric": client_profile["dimensions"]["APPROVAL_RESPONSIVENESS"],
                },
                {
                    "label": "Freelancer Communication vs. Client Communication",
                    "freelancer_metric": freelancer_profile["dimensions"]["COMMUNICATION_CONSISTENCY"],
                    "client_metric": client_profile["dimensions"]["COMMUNICATION_CONSISTENCY"],
                },
            ],
        }

    @staticmethod
    def create_correction_request(
        requester_id: str,
        project_id: str,
        correction_type: str,
        description: str,
        target_event_id: Optional[str] = None,
        supporting_evidence: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        return {
            "id": str(uuid4()),
            "requester_id": requester_id,
            "project_id": project_id,
            "target_event_id": target_event_id,
            "correction_type": correction_type,
            "description": description,
            "supporting_evidence": supporting_evidence or {},
            "review_status": "SUBMITTED",
            "reviewer_id": None,
            "review_reason": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "resolved_at": None,
        }

    @staticmethod
    def review_correction_request(
        correction: Dict[str, Any],
        reviewer_id: str,
        reviewer_role: str,
        decision: str,
        reason: str,
        previous_blackbox_hash: Optional[str] = None,
        next_sequence_number: int = 1,
    ) -> Dict[str, Any]:
        if reviewer_role.upper() not in {"ADMIN", "REVIEWER"}:
            raise PermissionError("Only authorized reviewers may adjudicate correction requests.")

        normalized_decision = decision.upper()
        if normalized_decision not in CORRECTION_STATUSES:
            raise ValueError(f"Invalid review_status: {decision}")

        updated = {
            **correction,
            "review_status": normalized_decision,
            "reviewer_id": reviewer_id,
            "review_reason": reason,
            "resolved_at": datetime.now(timezone.utc).isoformat()
            if normalized_decision in {"ACCEPTED", "REJECTED", "RESOLVED"}
            else None,
        }

        blackbox_event = None
        if normalized_decision == "ACCEPTED":
            blackbox_event = ProjectBlackBoxService.create_ledger_event(
                project_id=correction["project_id"],
                sequence_number=next_sequence_number,
                event_type="trust_record_corrected",
                actor_id=reviewer_id,
                actor_role="CLIENT",
                payload={
                    "correction_request_id": correction["id"],
                    "target_event_id": correction.get("target_event_id"),
                    "reason": reason,
                },
                previous_hash=previous_blackbox_hash,
            )

        return {"correction": updated, "blackbox_event": blackbox_event}
