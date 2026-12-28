import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.dual_trust import (
    CLIENT_DIMENSIONS,
    FREELANCER_DIMENSIONS,
    DualTrustService,
)


class TestDualTrustService(unittest.TestCase):
    def test_freelancer_profile_and_role_dimensions(self):
        events = [
            {"actor_role": "FREELANCER", "event_type": "invitation_accepted", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"actor_role": "FREELANCER", "event_type": "progress_update_posted", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"actor_role": "FREELANCER", "event_type": "milestone_submitted", "event_timestamp": "2026-12-03T10:00:00Z", "metadata": {"evidence_count": 2}},
            {"actor_role": "FREELANCER", "event_type": "progress_update_posted", "event_timestamp": "2026-12-04T10:00:00Z"},
        ]
        milestones = [{"status": "Approved"}, {"status": "In Progress"}]
        res = DualTrustService.calculate_trust_profile("f1", "FREELANCER", events, milestones)
        self.assertEqual(res["profile_status"], "LIMITED EVIDENCE")
        self.assertEqual(res["applicable_dimensions"], FREELANCER_DIMENSIONS)
        self.assertNotIn("PAYMENT_RECORD_RELIABILITY", res["dimensions"])
        self.assertIsNotNone(res["overall_indicator"])

    def test_client_profile_missing_payment_records_not_penalized(self):
        events = [
            {"actor_role": "CLIENT", "event_type": "project_created", "event_timestamp": "2026-12-01T10:00:00Z"},
            {"actor_role": "CLIENT", "event_type": "client_response_recorded", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"actor_role": "CLIENT", "event_type": "milestone_approved", "event_timestamp": "2026-12-03T10:00:00Z"},
        ]
        res = DualTrustService.calculate_trust_profile("c1", "CLIENT", events, [{"status": "Approved"}], payment_records=[])
        self.assertEqual(res["applicable_dimensions"], CLIENT_DIMENSIONS)
        self.assertIsNone(res["dimensions"]["PAYMENT_RECORD_RELIABILITY"]["observed_value"])
        self.assertEqual(res["dimensions"]["PAYMENT_RECORD_RELIABILITY"]["evidence_sufficiency"], "INSUFFICIENT")

    def test_insufficient_evidence_building_status(self):
        res = DualTrustService.calculate_trust_profile("f2", "FREELANCER", [])
        self.assertEqual(res["profile_status"], "BUILDING TRUST PROFILE")
        self.assertIsNone(res["overall_indicator"])

    def test_unverified_allegations_ignored(self):
        events = [
            {"actor_role": "FREELANCER", "event_type": "milestone_submitted", "is_unverified_allegation": True, "event_timestamp": "2026-12-01T10:00:00Z"},
        ]
        res = DualTrustService.calculate_trust_profile("f3", "FREELANCER", events)
        self.assertEqual(res["total_evidence_events"], 0)
        self.assertEqual(res["profile_status"], "BUILDING TRUST PROFILE")

    def test_correction_workflow_and_blackbox_event(self):
        req = DualTrustService.create_correction_request(
            requester_id="u1",
            project_id="p1",
            correction_type="INACCURATE_EVENT",
            description="Timestamp recorded during planned leave",
            target_event_id="e1",
        )
        self.assertEqual(req["review_status"], "SUBMITTED")

        # Unauthorized reviewer blocked
        with self.assertRaises(PermissionError):
            DualTrustService.review_correction_request(
                req, reviewer_id="u2", reviewer_role="FREELANCER", decision="ACCEPTED", reason="Self-approve"
            )

        # Authorized reviewer accepts -> creates Black Box correction event
        reviewed = DualTrustService.review_correction_request(
            req, reviewer_id="admin1", reviewer_role="ADMIN", decision="ACCEPTED", reason="Verified planned leave"
        )
        self.assertEqual(reviewed["correction"]["review_status"], "ACCEPTED")
        self.assertIsNotNone(reviewed["blackbox_event"])
        self.assertEqual(reviewed["blackbox_event"]["event_type"], "trust_record_corrected")

    def test_fair_two_sided_comparison(self):
        events = [
            {"actor_role": "CLIENT", "event_type": "milestone_approved", "event_timestamp": "2026-12-02T10:00:00Z"},
            {"actor_role": "FREELANCER", "event_type": "milestone_submitted", "event_timestamp": "2026-12-01T10:00:00Z"},
        ]
        comp = DualTrustService.compare_project_trust("p1", "c1", "f1", events, [{"status": "Approved"}])
        self.assertEqual(len(comp["fair_comparison_pairs"]), 2)
        self.assertEqual(comp["client_profile"]["role"], "CLIENT")
        self.assertEqual(comp["freelancer_profile"]["role"], "FREELANCER")


if __name__ == "__main__":
    unittest.main()
