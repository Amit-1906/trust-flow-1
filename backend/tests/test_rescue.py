import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.rescue import ProjectRescueService


class TestProjectRescueService(unittest.TestCase):
    def test_insufficient_data_readiness(self):
        res = ProjectRescueService.calculate_readiness({"id": "p1"}, [], [])
        self.assertEqual(res["readiness_status"], "Insufficient data")
        self.assertIsNone(res["readiness_score"])

    def test_state_reconstruction_and_handover_excludes_secrets(self):
        project = {
            "id": "p1",
            "title": "Fintech Core",
            "status": "Active",
            "budget": 20000,
            "currency": "USD",
            "scope": {"objectives": "Build API", "deliverables": "REST endpoints"},
        }
        milestones = [
            {"title": "M1", "status": "Approved"},
            {"title": "M2", "status": "In Progress"},
        ]
        events = [{"created_at": "2026-12-27T10:00:00Z"}]
        pkg = ProjectRescueService.generate_handover_package(
            project, milestones, events, "Extended inactivity"
        )
        self.assertEqual(pkg["sections"]["B_completed_work"]["completed_milestones"], ["M1"])
        self.assertEqual(pkg["sections"]["C_work_in_progress"]["in_progress_count"], 1)
        self.assertFalse(pkg["sections"]["E_technical_handover"]["secret_values_included"])


if __name__ == "__main__":
    unittest.main()
