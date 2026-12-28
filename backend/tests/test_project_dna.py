import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.project_dna import ProjectDNAService


class TestProjectDNAService(unittest.TestCase):
    def test_insufficient_data(self):
        res = ProjectDNAService.analyze_project("p1", [{"id": "1", "event_type": "project_created", "actor_role": "CLIENT", "event_timestamp": "2026-12-01T10:00:00Z"}])
        self.assertEqual(res["dna_status"], "Building Project DNA")
        self.assertEqual(res["events_analyzed"], 1)
        self.assertIsNone(res["dimensions"])
        self.assertEqual(res["anomalies"], [])

    def test_stable_project_activity(self):
        events = [
            {"id": str(i), "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": f"2026-12-0{i+1}T10:00:00Z"}
            for i in range(6)
        ]
        res = ProjectDNAService.analyze_project("p2", events)
        self.assertEqual(res["dna_status"], "Active Baseline")
        self.assertEqual(len(res["anomalies"]), 0)

    def test_sudden_response_time_spike(self):
        events = [
            {"id": "1", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"id": "2", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T14:00:00Z"},
            {"id": "3", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T18:00:00Z"},
            {"id": "4", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T22:00:00Z"},
            {"id": "5", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-04T22:00:00Z"},
        ]
        res = ProjectDNAService.analyze_project("p3", events, ignore_weekends=False)
        self.assertTrue(any(a["dimension"] == "Communication" for a in res["anomalies"]))

    def test_planned_leave_ignored(self):
        events = [
            {"id": "1", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"id": "2", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T14:00:00Z"},
            {"id": "3", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T18:00:00Z"},
            {"id": "4", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-01T22:00:00Z"},
            {"id": "5", "event_type": "progress_update_posted", "actor_role": "FREELANCER", "event_timestamp": "2026-12-04T22:00:00Z"},
        ]
        res = ProjectDNAService.analyze_project("p4", events, planned_leave_dates=["2026-12-04"])
        self.assertFalse(any(a["dimension"] == "Communication" for a in res["anomalies"]))

    def test_scope_and_revision_anomalies(self):
        events = [
            {"id": "1", "event_type": "project_created", "actor_role": "CLIENT", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"id": "2", "event_type": "scope_changed", "actor_role": "CLIENT", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"id": "3", "event_type": "requirement_added", "actor_role": "CLIENT", "event_timestamp": "2026-12-03T10:00:00Z"},
            {"id": "4", "event_type": "revision_requested", "actor_role": "CLIENT", "event_timestamp": "2026-12-04T10:00:00Z"},
            {"id": "5", "event_type": "revision_requested", "actor_role": "CLIENT", "event_timestamp": "2026-12-05T10:00:00Z"},
        ]
        res = ProjectDNAService.analyze_project("p5", events)
        dims = {a["dimension"] for a in res["anomalies"]}
        self.assertIn("Scope Stability", dims)
        self.assertIn("Delivery", dims)


if __name__ == "__main__":
    unittest.main()
