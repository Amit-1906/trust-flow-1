import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.risk_engine import ProjectRiskEngine


class TestProjectRiskEngine(unittest.TestCase):
    def test_low_risk_stable_project(self):
        events = [
            {"event_type": "project_created", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"event_type": "milestone_approved", "event_timestamp": "2026-12-05T10:00:00Z"},
        ]
        milestones = [{"status": "Approved"}]
        res = ProjectRiskEngine.evaluate_project("p1", events, milestones)
        self.assertEqual(res["predictions"]["deadline_failure"]["risk_level"], "LOW")
        self.assertEqual(res["predictions"]["deadline_failure"]["prediction_status"], "PROVISIONAL")
        self.assertIsNone(res["predictions"]["deadline_failure"]["confidence"])

    def test_increasing_deadline_and_dispute_risk(self):
        events = [
            {"event_type": "revision_requested", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"event_type": "revision_requested", "event_timestamp": "2026-12-03T10:00:00Z"},
            {"event_type": "scope_changed", "event_timestamp": "2026-12-04T10:00:00Z"},
        ]
        milestones = [{"status": "Overdue"}]
        res = ProjectRiskEngine.evaluate_project("p2", events, milestones)
        self.assertGreaterEqual(res["predictions"]["deadline_failure"]["risk_score"], 50.0)
        self.assertGreaterEqual(res["predictions"]["project_dispute"]["risk_score"], 45.0)
        self.assertTrue(len(res["warnings"]) >= 2)

    def test_prevent_future_data_leakage(self):
        events = [
            {"event_type": "project_created", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"event_type": "payment_delayed", "event_timestamp": "2026-12-10T10:00:00Z"},
        ]
        res = ProjectRiskEngine.evaluate_project(
            "p3", events, as_of_timestamp="2026-12-05T00:00:00Z"
        )
        self.assertEqual(res["predictions"]["client_payment_delay"]["risk_score"], 0.0)


if __name__ == "__main__":
    unittest.main()
