from datetime import datetime, timezone
from statistics import median
from typing import Any, Dict, List, Optional


def _parse_ts(ts: str) -> Optional[datetime]:
    if not ts:
        return None
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError:
        return None


def extract_behavioral_features(events: List[Dict[str, Any]]) -> Dict[str, Optional[float]]:
    """
    Extract behavioral features from actual stored project events.
    Missing data is returned as None rather than fabricated or treated as failure.
    """
    if not events:
        return {
            "total_events": 0.0,
            "client_events": 0.0,
            "freelancer_events": 0.0,
            "milestones_created": 0.0,
            "milestones_submitted": 0.0,
            "milestones_approved": 0.0,
            "revision_requests": 0.0,
            "scope_changes": 0.0,
            "milestone_completion_ratio": None,
            "avg_response_interval_hours": None,
            "median_response_interval_hours": None,
            "longest_response_interval_hours": None,
            "recent_inactivity_hours": None,
        }

    sorted_events = sorted(
        events,
        key=lambda e: e.get("event_timestamp") or e.get("created_at") or "",
    )

    timestamps = [
        _parse_ts(e.get("event_timestamp") or e.get("created_at") or "")
        for e in sorted_events
    ]
    valid_ts = [t for t in timestamps if t is not None]

    intervals_hours: List[float] = []
    for i in range(1, len(valid_ts)):
        diff_h = (valid_ts[i] - valid_ts[i - 1]).total_seconds() / 3600.0
        if diff_h >= 0:
            intervals_hours.append(diff_h)

    created_count = sum(1 for e in events if e.get("event_type") == "milestone_created")
    submitted_count = sum(1 for e in events if e.get("event_type") == "milestone_submitted")
    approved_count = sum(1 for e in events if e.get("event_type") == "milestone_approved")
    revision_count = sum(1 for e in events if e.get("event_type") == "revision_requested")
    scope_count = sum(
        1
        for e in events
        if e.get("event_type") in {"scope_changed", "requirement_added", "requirement_removed", "deliverable_modified"}
    )

    client_events = sum(1 for e in events if str(e.get("actor_role")).upper() == "CLIENT")
    freelancer_events = sum(1 for e in events if str(e.get("actor_role")).upper() == "FREELANCER")

    recent_inactivity = None
    if valid_ts:
        recent_inactivity = round(
            (datetime.now(timezone.utc) - valid_ts[-1]).total_seconds() / 3600.0, 2
        )

    return {
        "total_events": float(len(events)),
        "client_events": float(client_events),
        "freelancer_events": float(freelancer_events),
        "milestones_created": float(created_count),
        "milestones_submitted": float(submitted_count),
        "milestones_approved": float(approved_count),
        "revision_requests": float(revision_count),
        "scope_changes": float(scope_count),
        "milestone_completion_ratio": round(approved_count / created_count, 3)
        if created_count > 0
        else None,
        "avg_response_interval_hours": round(sum(intervals_hours) / len(intervals_hours), 2)
        if intervals_hours
        else None,
        "median_response_interval_hours": round(median(intervals_hours), 2)
        if intervals_hours
        else None,
        "longest_response_interval_hours": round(max(intervals_hours), 2)
        if intervals_hours
        else None,
        "recent_inactivity_hours": recent_inactivity,
    }
