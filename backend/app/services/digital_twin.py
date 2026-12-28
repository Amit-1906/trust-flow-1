from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from app.services.risk_engine import ProjectRiskEngine

SUPPORTED_SCENARIOS = {
    "deadline_extended",
    "scope_increased",
    "client_approval_delayed",
    "freelancer_activity_reduced",
    "additional_milestone",
    "dependency_blocked",
    "payment_delayed",
}


class DigitalTwinService:
    """
    Live Project Digital Twin & What-If Simulator.
    Operates strictly on deep-copied snapshots and NEVER mutates real project records.
    """

    @staticmethod
    def simulate(
        project: Dict[str, Any],
        milestones: List[Dict[str, Any]],
        events: List[Dict[str, Any]],
        scenario: str,
        parameter_value: float = 0.0,
    ) -> Dict[str, Any]:
        if scenario not in SUPPORTED_SCENARIOS:
            raise ValueError(f"Unsupported simulation scenario: {scenario}")

        sim_project = deepcopy(project)
        sim_milestones = deepcopy(milestones)
        sim_events = deepcopy(events)

        baseline_risk = ProjectRiskEngine.evaluate_project(
            project_id=str(project.get("id", "unknown")),
            events=events,
            milestones=milestones,
        )

        budget_delta = 0.0
        timeline_delta_days = 0
        recommended_action = "Monitor project cadence."

        if scenario == "deadline_extended":
            days = int(parameter_value or 7)
            timeline_delta_days = days
            recommended_action = f"Update milestone deadlines by +{days} days and record agreement version."
        elif scenario == "scope_increased":
            pct = float(parameter_value or 20.0)
            budget_delta = round(float(sim_project.get("budget", 0)) * (pct / 100.0), 2)
            sim_events.append({"event_type": "scope_changed"})
            sim_events.append({"event_type": "requirement_added"})
            recommended_action = f"Issue scope addendum (+{pct}%) and allocate milestone budget."
        elif scenario == "client_approval_delayed":
            sim_events.append({"event_type": "revision_requested"})
            recommended_action = "Send structured approval reminder to client."
        elif scenario == "freelancer_activity_reduced":
            if sim_milestones:
                sim_milestones[0]["status"] = "Overdue"
            recommended_action = "Trigger status check-in via Autonomous Recovery."
        elif scenario == "additional_milestone":
            amt = float(parameter_value or 1500.0)
            budget_delta = amt
            sim_milestones.append({"title": "Simulated Milestone", "status": "Not Started", "amount": amt})
            recommended_action = "Confirm total budget ceiling before adding milestone."
        elif scenario == "dependency_blocked":
            if sim_milestones:
                sim_milestones[0]["status"] = "Overdue"
            sim_events.append({"event_type": "revision_requested"})
            recommended_action = "Re-sequence dependent milestones to unblock delivery."
        elif scenario == "payment_delayed":
            sim_events.append({"event_type": "payment_delayed"})
            recommended_action = "Review upcoming payment obligation in Financial Protection."

        simulated_risk = ProjectRiskEngine.evaluate_project(
            project_id=str(project.get("id", "unknown")),
            events=sim_events,
            milestones=sim_milestones,
        )

        return {
            "simulation_only": True,
            "real_data_modified": False,
            "scenario": scenario,
            "parameter_value": parameter_value,
            "baseline_risk": baseline_risk["predictions"],
            "simulated_risk": simulated_risk["predictions"],
            "timeline_delta_days": timeline_delta_days,
            "estimated_budget_delta": budget_delta,
            "recommended_action": recommended_action,
            "simulated_at": datetime.now(timezone.utc).isoformat(),
        }
