import hashlib
import hmac
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.financial import FinancialIntelligenceService


class TestFinancialIntelligenceService(unittest.TestCase):
    def test_project_budget_and_overdue_calculations(self):
        project = {"id": "p1", "budget": 10000, "currency": "USD"}
        milestones = [{"amount": 4000}, {"amount": 6000}]
        obligations = [
            {"id": "o1", "amount": 4000, "status": "PAYMENT_CONFIRMED", "due_date": "2026-12-01"},
            {"id": "o2", "amount": 6000, "status": "PENDING", "due_date": "2026-12-10"},
        ]
        res = FinancialIntelligenceService.calculate_project_financials(
            project, milestones, obligations, today_str="2026-12-15"
        )
        self.assertEqual(res["agreed_budget"], 10000.0)
        self.assertEqual(res["paid_amount"], 4000.0)
        self.assertEqual(res["pending_amount"], 6000.0)
        self.assertEqual(res["overdue_amount"], 6000.0)

    def test_invoice_decimal_tax_and_currency_validation(self):
        inv = FinancialIntelligenceService.build_invoice(
            project_id="p1",
            project_currency="USD",
            invoice_number="INV-001",
            issuer_id="u1",
            due_date="2026-12-30",
            line_items=[{"description": "API Core", "quantity": 2, "unit_price": "1250.55"}],
            tax_rate_percent=10.0,
        )
        self.assertEqual(inv["subtotal"], 2501.1)
        self.assertEqual(inv["tax_details"]["tax_amount"], 250.11)
        self.assertEqual(inv["amount"], 2751.21)

        with self.assertRaises(ValueError):
            FinancialIntelligenceService.build_invoice(
                project_id="p1",
                project_currency="USD",
                invoice_number="INV-002",
                issuer_id="u1",
                due_date="2026-12-30",
                line_items=[{"description": "Item", "quantity": 1, "unit_price": 100}],
                currency="EUR",
            )

    def test_payment_status_transitions_and_dispute(self):
        ob = {"id": "o1", "status": "PENDING"}
        reported = FinancialIntelligenceService.transition_payment_status(ob, "PAYMENT_REPORTED", "CLIENT")
        self.assertEqual(reported["status"], "PAYMENT_REPORTED")

        confirmed = FinancialIntelligenceService.transition_payment_status(
            reported, "PAYMENT_CONFIRMED", "FREELANCER", evidence_reference="TXN-999"
        )
        self.assertEqual(confirmed["status"], "PAYMENT_CONFIRMED")

        disputed = FinancialIntelligenceService.transition_payment_status(confirmed, "DISPUTED", "CLIENT")
        self.assertEqual(disputed["status"], "DISPUTED")

        with self.assertRaises(ValueError):
            FinancialIntelligenceService.transition_payment_status({"id": "o2", "status": "CANCELLED"}, "PAYMENT_CONFIRMED", "CLIENT")

    def test_payment_risk_and_missing_data(self):
        empty_risk = FinancialIntelligenceService.assess_payment_risk([])
        self.assertEqual(empty_risk["risk_status"], "Insufficient data")

        risk = FinancialIntelligenceService.assess_payment_risk(
            [{"id": "o1", "status": "PENDING", "due_date": "2026-12-01"}],
            today_str="2026-12-10",
        )
        self.assertEqual(len(risk["warnings"]), 1)
        self.assertEqual(risk["warnings"][0]["category"], "OVERDUE_OBLIGATION")

    def test_webhook_signature_verification(self):
        secret = "test_webhook_secret"
        payload = b'{"event":"payment.captured"}'
        sig = hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()
        self.assertTrue(FinancialIntelligenceService.verify_webhook_signature(payload, sig, secret))
        self.assertFalse(FinancialIntelligenceService.verify_webhook_signature(payload, "bad-sig", secret))

    def test_csv_export(self):
        csv_text = FinancialIntelligenceService.build_csv_report(
            "p1", "USD", [{"id": "o1", "amount": 500, "currency": "USD", "due_date": "2026-12-30", "status": "PENDING"}]
        )
        self.assertIn("project_id,obligation_id,amount,currency,due_date,status", csv_text)
        self.assertIn("p1,o1,500.00,USD,2026-12-30,PENDING", csv_text)


if __name__ == "__main__":
    unittest.main()
