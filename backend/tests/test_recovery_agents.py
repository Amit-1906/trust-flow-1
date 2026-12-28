import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.recovery_agents import RecoveryOrchestrator, RecoveryState


class TestRecoveryAgents(unittest.TestCase):
    def test_full_multi_agent_workflow(self):
        state: RecoveryState = {
            "project_id": "p1",
            "trigger_id": "w1",
            "risk_category": "deadline_failure",
            "evidence": {
                "events": [{"id": "e1", "event_type": "milestone_created"}],
                "milestones": [{"id": "m1", "status": "Overdue"}],
                "scope": {"revision_policy": "Up to 2 revisions"},
                "submissions": [],
            },
            "investigation_results": {},
            "contract_results": {},
            "verification_results": {},
            "recovery_plan": {},
            "approval_status": "Pending Approval",
            "approved_actions": [],
            "execution_results": [],
            "outcome_status": "Open",
        }
        state = RecoveryOrchestrator.run_investigation(state)
        state = RecoveryOrchestrator.run_contract_analysis(state)
        state = RecoveryOrchestrator.run_work_verification(state)
        state = RecoveryOrchestrator.run_recovery_planning(state)

        self.assertEqual(state["investigation_results"]["agent"], "RiskInvestigationAgent")
        self.assertEqual(state["contract_results"]["agent"], "ContractIntelligenceAgent")
        self.assertEqual(state["verification_results"]["agent"], "WorkVerificationAgent")
        self.assertEqual(state["recovery_plan"]["agent"], "RecoveryStrategyAgent")
        self.assertEqual(state["approval_status"], "Pending Approval")

    def test_execution_requires_approval(self):
        with self.assertRaises(PermissionError):
            RecoveryOrchestrator.execute_approved_action(
                {"action_id": "a1", "action_type": "schedule_review"},
                "Pending Approval",
            )

    def test_forbidden_autonomous_action_blocked(self):
        with self.assertRaises(PermissionError):
            RecoveryOrchestrator.execute_approved_action(
                {"action_id": "a2", "action_type": "release_payment"},
                "Approved",
            )

    def test_approved_action_executes(self):
        res = RecoveryOrchestrator.execute_approved_action(
            {"action_id": "a3", "action_type": "schedule_review"},
            "Approved",
        )
        self.assertEqual(res["execution_status"], "completed")


if __name__ == "__main__":
    unittest.main()
