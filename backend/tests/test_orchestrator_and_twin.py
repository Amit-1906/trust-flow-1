import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

try:
    from fastapi.testclient import TestClient
    from app.main import app
    FASTAPI_AVAILABLE = True
except ImportError:
    TestClient = None
    app = None
    FASTAPI_AVAILABLE = False

from app.services.digital_twin import DigitalTwinService
from app.services.orchestrator import IntelligenceOrchestrator


class TestOrchestratorAndDigitalTwin(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app) if FASTAPI_AVAILABLE else None

    def test_digital_twin_does_not_mutate_real_data(self):
        project = {"id": "p1", "title": "Core API", "budget": 10000, "currency": "USD"}
        milestones = [{"title": "M1", "status": "In Progress", "amount": 5000}]
        events = [{"event_type": "project_created"}]

        sim = DigitalTwinService.simulate(
            project, milestones, events, scenario="scope_increased", parameter_value=25
        )
        self.assertTrue(sim["simulation_only"])
        self.assertFalse(sim["real_data_modified"])
        self.assertEqual(sim["estimated_budget_delta"], 2500.0)
        # Ensure original milestones/events were not mutated
        self.assertEqual(len(milestones), 1)
        self.assertEqual(len(events), 1)
        self.assertEqual(milestones[0]["status"], "In Progress")

    def test_unified_orchestrator_end_to_end_pipeline(self):
        events = [
            {"id": "1", "actor_role": "CLIENT", "event_type": "project_created", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"id": "2", "actor_role": "FREELANCER", "event_type": "milestone_submitted", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"id": "3", "actor_role": "CLIENT", "event_type": "revision_requested", "event_timestamp": "2026-12-03T10:00:00Z"},
            {"id": "4", "actor_role": "CLIENT", "event_type": "scope_changed", "event_timestamp": "2026-12-04T10:00:00Z"},
            {"id": "5", "actor_role": "CLIENT", "event_type": "revision_requested", "event_timestamp": "2026-12-05T10:00:00Z"},
        ]
        milestones = [{"id": "m1", "status": "Overdue"}]
        res = IntelligenceOrchestrator.process_project_event(
            project_id="p1",
            trigger_event={"event_type": "revision_requested", "actor_id": "c1", "actor_role": "CLIENT"},
            all_events=events,
            milestones=milestones,
        )
        self.assertEqual(res["dna"]["dna_status"], "Active Baseline")
        self.assertTrue(len(res["risk"]["warnings"]) >= 1)
        self.assertIsNotNone(res["recovery"])
        self.assertEqual(res["recovery"]["approval_status"], "Pending Approval")
        self.assertEqual(res["blackbox_checkpoint"]["hash_algorithm"], "SHA-256")

    @unittest.skipUnless(FASTAPI_AVAILABLE, "fastapi not installed in system Python")
    def test_health_endpoints_and_security_401(self):
        self.assertEqual(self.client.get("/health").status_code, 200)
        self.assertEqual(self.client.get("/health/database").status_code, 200)
        self.assertEqual(self.client.get("/health/ai").status_code, 200)
        self.assertEqual(self.client.get("/health/workers").status_code, 200)

        # Unauthorized requests must be rejected with 401
        unauth = self.client.post(
            "/api/v1/projects/p1/digital-twin/simulate",
            json={"scenario": "scope_increased"},
        )
        self.assertEqual(unauth.status_code, 401)

        # Authorized Digital Twin request succeeds
        auth = self.client.post(
            "/api/v1/projects/p1/digital-twin/simulate",
            headers={"Authorization": "Bearer test-token"},
            json={
                "project": {"budget": 10000},
                "milestones": [],
                "events": [],
                "scenario": "deadline_extended",
                "parameter_value": 5,
            },
        )
        self.assertEqual(auth.status_code, 200)
        self.assertEqual(auth.json()["timeline_delta_days"], 5)

    def test_ai_assistant_deterministic_fallback(self):
        ans = IntelligenceOrchestrator.answer_assistant_query(
            query="Why is my project at risk?",
            project={"id": "p1", "title": "Alpha"},
            events=[{"event_type": "revision_requested"}],
            milestones=[{"status": "Overdue"}],
        )
        self.assertIn("Provisional warning", ans["answer"])
        self.assertTrue(ans["is_estimate"])


if __name__ == "__main__":
    unittest.main()
