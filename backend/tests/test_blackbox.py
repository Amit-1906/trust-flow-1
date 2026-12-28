import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.blackbox import (
    GENESIS_HASH,
    ProjectBlackBoxService,
    compute_file_hash,
)


class TestProjectBlackBox(unittest.TestCase):
    def test_genesis_and_chain_verification(self):
        e1 = ProjectBlackBoxService.create_ledger_event(
            project_id="p1",
            sequence_number=1,
            event_type="project_created",
            actor_id="u1",
            actor_role="CLIENT",
            payload={"title": "Test Project"},
            previous_hash=GENESIS_HASH,
        )
        e2 = ProjectBlackBoxService.create_ledger_event(
            project_id="p1",
            sequence_number=2,
            event_type="milestone_created",
            actor_id="u1",
            actor_role="CLIENT",
            payload={"title": "M1"},
            previous_hash=e1["event_hash"],
        )
        res = ProjectBlackBoxService.verify_chain([e1, e2])
        self.assertEqual(res["verification_status"], "VERIFIED")
        self.assertEqual(res["events_verified"], 2)

    def test_tamper_detection(self):
        e1 = ProjectBlackBoxService.create_ledger_event(
            project_id="p1",
            sequence_number=1,
            event_type="project_created",
            actor_id="u1",
            actor_role="CLIENT",
            payload={"budget": 1000},
            previous_hash=GENESIS_HASH,
        )
        e1["payload"]["budget"] = 9999  # Tamper payload
        res = ProjectBlackBoxService.verify_chain([e1])
        self.assertEqual(res["verification_status"], "TAMPER_DETECTED")

    def test_incomplete_chain_detection(self):
        e2 = ProjectBlackBoxService.create_ledger_event(
            project_id="p1",
            sequence_number=2,
            event_type="milestone_created",
            actor_id="u1",
            actor_role="CLIENT",
            payload={"title": "M1"},
            previous_hash=GENESIS_HASH,
        )
        res = ProjectBlackBoxService.verify_chain([e2])
        self.assertEqual(res["verification_status"], "INCOMPLETE_CHAIN")

    def test_file_hash_matching(self):
        h1 = compute_file_hash(b"deliverable-v1")
        h2 = compute_file_hash(b"deliverable-v1")
        h3 = compute_file_hash(b"deliverable-v2")
        self.assertEqual(h1, h2)
        self.assertNotEqual(h1, h3)


if __name__ == "__main__":
    unittest.main()
