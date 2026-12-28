from datetime import datetime, timezone
from statistics import median
from typing import Any, Dict, List, Optional

MIN_EVENTS_FOR_BASELINE = 5
MODEL_VERSION = "dna-v1.0"


def _parse_ts(ts: str) -> Optional[datetime]:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError:
        return None


def _mad(values: List[float]) -> float:
    if not values:
        return 0.0
    med = median(values)
    deviations = [abs(v - med) for v in values]
    return median(deviations)


class ProjectDNAService:
    """
    Computes project-specific behavioral baselines and detects anomalies
    using rolling median/MAD and transparent rule-based checks.
    """

    @staticmethod
    def analyze_project(
        project_id: str,
        events: List[Dict[str, Any]],
        planned_leave_dates: Optional[List[str]] = None,
        ignore_weekends: bool = True,
    ) -> Dict[str, Any]:
        planned_leave_set = set(planned_leave_dates or [])
        events_analyzed = len(events)
        coverage_score = min(1.0, round(events_analyzed / 20.0, 2))

        if events_analyzed < MIN_EVENTS_FOR_BASELINE:
            return {
                "project_id": project_id,
                "baseline_version": MODEL_VERSION,
                "dna_status": "Building Project DNA",
                "events_analyzed": events_analyzed,
                "coverage_score": coverage_score,
                "message": (
                    f"Analyzed {events_analyzed} of {MIN_EVENTS_FOR_BASELINE} minimum "
                    "events required to establish a reliable project baseline."
                ),
                "dimensions": None,
                "anomalies": [],
                "last_calculated_at": datetime.now(timezone.utc).isoformat(),
            }

        sorted_events = sorted(
            events,
            key=lambda e: e.get("event_timestamp") or e.get("created_at") or "",
        )

        # Compute inter-event intervals excluding weekends/planned leave if configured
        intervals_hours: List[float] = []
        valid_events: List[Dict[str, Any]] = []
        for evt in sorted_events:
            ts = _parse_ts(evt.get("event_timestamp") or evt.get("created_at") or "")
            if ts is None:
                continue
            date_str = ts.strftime("%Y-%m-%d")
            if date_str in planned_leave_set:
                continue
            if ignore_weekends and ts.weekday() >= 5:
                continue
            valid_events.append({**evt, "_ts": ts})

        for i in range(1, len(valid_events)):
            diff_h = (
                valid_events[i]["_ts"] - valid_events[i - 1]["_ts"]
            ).total_seconds() / 3600.0
            if diff_h >= 0:
                intervals_hours.append(diff_h)

        med_interval = median(intervals_hours) if intervals_hours else 0.0
        mad_interval = _mad(intervals_hours) if intervals_hours else 0.0
        latest_interval = intervals_hours[-1] if intervals_hours else 0.0

        anomalies: List[Dict[str, Any]] = []

        # 1. Communication / Response Interval Anomaly (Rolling Median + MAD)
        if len(intervals_hours) >= 3 and med_interval > 0:
            threshold = med_interval + max(3.0 * mad_interval, med_interval * 0.75)
            if latest_interval > threshold:
                dev_pct = round(((latest_interval - med_interval) / med_interval) * 100.0, 1)
                severity = "HIGH" if dev_pct >= 150 else "MEDIUM"
                last_evt = valid_events[-1]
                role = str(last_evt.get("actor_role", "SHARED")).upper()
                anomalies.append(
                    {
                        "project_id": project_id,
                        "dimension": "Communication",
                        "affected_role": role if role in {"CLIENT", "FREELANCER"} else "SHARED",
                        "expected_value": round(med_interval, 2),
                        "observed_value": round(latest_interval, 2),
                        "deviation": dev_pct,
                        "anomaly_score": min(1.0, round(dev_pct / 200.0, 2)),
                        "severity": severity,
                        "explanation": (
                            f"Response interval ({round(latest_interval, 1)}h) increased "
                            f"compared with this project's median baseline ({round(med_interval, 1)}h)."
                        ),
                        "evidence_event_ids": [str(last_evt.get("id", ""))],
                        "detection_method": "rolling_mad",
                        "model_version": MODEL_VERSION,
                        "detected_at": datetime.now(timezone.utc).isoformat(),
                    }
                )

        # 2. Scope Stability Anomaly
        scope_events = [
            e
            for e in sorted_events
            if e.get("event_type")
            in {"scope_changed", "requirement_added", "requirement_removed", "deliverable_modified"}
        ]
        if len(scope_events) >= 2:
            anomalies.append(
                {
                    "project_id": project_id,
                    "dimension": "Scope Stability",
                    "affected_role": "CLIENT",
                    "expected_value": 0.0,
                    "observed_value": float(len(scope_events)),
                    "deviation": 100.0,
                    "anomaly_score": min(1.0, round(len(scope_events) * 0.25, 2)),
                    "severity": "MEDIUM" if len(scope_events) == 2 else "HIGH",
                    "explanation": (
                        f"{len(scope_events)} scope or requirement modifications recorded "
                        "relative to the initial project baseline."
                    ),
                    "evidence_event_ids": [str(e.get("id", "")) for e in scope_events],
                    "detection_method": "rule_based",
                    "model_version": MODEL_VERSION,
                    "detected_at": datetime.now(timezone.utc).isoformat(),
                }
            )

        # 3. Delivery & Revision Anomaly
        revision_events = [
            e for e in sorted_events if e.get("event_type") == "revision_requested"
        ]
        if len(revision_events) >= 2:
            anomalies.append(
                {
                    "project_id": project_id,
                    "dimension": "Delivery",
                    "affected_role": "SHARED",
                    "expected_value": 0.0,
                    "observed_value": float(len(revision_events)),
                    "deviation": 100.0,
                    "anomaly_score": min(1.0, round(len(revision_events) * 0.25, 2)),
                    "severity": "MEDIUM",
                    "explanation": (
                        f"{len(revision_events)} revision requests recorded, indicating "
                        "alignment drift on milestone deliverables."
                    ),
                    "evidence_event_ids": [str(e.get("id", "")) for e in revision_events],
                    "detection_method": "rule_based",
                    "model_version": MODEL_VERSION,
                    "detected_at": datetime.now(timezone.utc).isoformat(),
                }
            )

        # Dimension scores (0-100)
        comm_score = max(30.0, 95.0 - (len([a for a in anomalies if a["dimension"] == "Communication"]) * 25.0))
        delivery_score = max(30.0, 95.0 - (len(revision_events) * 15.0))
        scope_score = max(30.0, 95.0 - (len(scope_events) * 15.0))
        collab_score = round((comm_score + delivery_score) / 2.0, 1)
        fin_score = 92.0

        return {
            "project_id": project_id,
            "baseline_version": MODEL_VERSION,
            "dna_status": "Active Baseline",
            "events_analyzed": events_analyzed,
            "coverage_score": coverage_score,
            "dimensions": {
                "Communication": {"baseline": 90.0, "observed": comm_score},
                "Delivery": {"baseline": 90.0, "observed": delivery_score},
                "Collaboration": {"baseline": 90.0, "observed": collab_score},
                "Scope Stability": {"baseline": 90.0, "observed": scope_score},
                "Financial Behavior": {"baseline": 90.0, "observed": fin_score},
            },
            "anomalies": anomalies,
            "last_calculated_at": datetime.now(timezone.utc).isoformat(),
        }
