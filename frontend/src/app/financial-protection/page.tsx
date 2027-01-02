"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Download,
  FileText,
  Plus,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/shared/page-header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { isPublicTestMode } from "@/lib/public-test-mode";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import type { MilestoneRecord, ProjectRecord } from "@/types/project";

interface InvoiceItem {
  id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  due_date: string;
  status: string;
  created_at: string;
}

interface ObligationItem {
  id: string;
  amount: number;
  currency: string;
  due_date: string;
  status: string;
}

export default function FinancialProtectionPage() {
  const { profile, supabaseReady } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [obligations, setObligations] = useState<ObligationItem[]>([]);
  const [todayStr, setTodayStr] = useState("");

  // Invoice Modal
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invNumber, setInvNumber] = useState("INV-2026-001");
  const [invDesc, setInvDesc] = useState("Milestone Deliverable");
  const [invAmount, setInvAmount] = useState("2500");
  const [invTaxRate, setInvTaxRate] = useState("0");
  const [invDueDate, setInvDueDate] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setTodayStr(new Date().toISOString().slice(0, 10));
  }, []);

  const loadProjects = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || (!profile && !isPublicTestMode())) return;
    const { data } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });
    const list = (data as ProjectRecord[]) || [];
    setProjects(list);
    if (list.length > 0 && !selectedProjectId) {
      setSelectedProjectId(list[0].id);
    }
  }, [profile, selectedProjectId]);

  const loadFinancials = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !selectedProjectId) return;
    const [{ data: ms }, { data: invs }, { data: obs }] = await Promise.all([
      supabase.from("milestones").select("*").eq("project_id", selectedProjectId),
      supabase
        .from("project_invoices")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("created_at", { ascending: false }),
      supabase
        .from("project_payment_obligations")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("due_date", { ascending: true }),
    ]);
    setMilestones((ms as MilestoneRecord[]) || []);
    setInvoices((invs as InvoiceItem[]) || []);
    setObligations((obs as ObligationItem[]) || []);
  }, [selectedProjectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    loadFinancials();
  }, [loadFinancials]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const currency = selectedProject?.currency || "USD";
  const agreedBudget = Number(selectedProject?.budget || 0);
  const milestoneTotal = milestones.reduce((s, m) => s + Number(m.amount), 0);
  const obligatedTotal = obligations
    .filter((o) => o.status !== "CANCELLED")
    .reduce((s, o) => s + Number(o.amount), 0);
  const confirmedTotal = obligations
    .filter((o) => o.status === "PAYMENT_CONFIRMED")
    .reduce((s, o) => s + Number(o.amount), 0);
  const overdueTotal = obligations
    .filter(
      (o) =>
        o.status === "OVERDUE" ||
        ((o.status === "PENDING" || o.status === "DUE") &&
          todayStr &&
          o.due_date < todayStr)
    )
    .reduce((s, o) => s + Number(o.amount), 0);
  const pendingTotal = Math.max(0, obligatedTotal - confirmedTotal);

  const chartData = [
    { name: "Agreed Budget", amount: agreedBudget },
    { name: "Milestones", amount: milestoneTotal },
    { name: "Obligations", amount: obligatedTotal },
    { name: "Confirmed Paid", amount: confirmedTotal },
  ];

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !selectedProject) return;
    const supabase = createClient();
    if (!supabase) return;

    const sub = Math.round((parseFloat(invAmount) || 0) * 100) / 100;
    const taxRate = Math.max(0, parseFloat(invTaxRate) || 0);
    const taxAmt = Math.round(sub * (taxRate / 100) * 100) / 100;
    const total = Math.round((sub + taxAmt) * 100) / 100;

    const { error } = await supabase.from("project_invoices").insert({
      project_id: selectedProject.id,
      invoice_number: invNumber.trim(),
      issuer_id: profile.id,
      line_items: [{ description: invDesc, quantity: 1, unit_price: sub, line_total: sub }],
      subtotal: sub,
      tax_details: { tax_rate_percent: taxRate, tax_amount: taxAmt, user_configured: true },
      amount: total,
      currency,
      due_date: invDueDate || selectedProject.expected_end_date,
      status: "ISSUED",
    });

    if (error) {
      setStatusMsg(`Invoice error: ${error.message}`);
    } else {
      setStatusMsg(`Invoice ${invNumber} created (${total.toFixed(2)} ${currency}).`);
      setInvoiceOpen(false);
      await loadFinancials();
    }
  }

  function handleExportCsv() {
    const header = "project_id,invoice_number,amount,currency,due_date,status\n";
    const rows = invoices
      .map(
        (i) =>
          `${selectedProjectId},${i.invoice_number},${Number(i.amount).toFixed(2)},${i.currency},${i.due_date},${i.status}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trustflow-finance-${selectedProjectId || "report"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <PageHeader
        title="Financial Protection Intelligence"
        description="Milestone-linked payment obligations, invoicing, evidence tracking, and payment risk monitoring."
        badge="Record Ledger"
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleExportCsv}
              disabled={!selectedProjectId}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Button
              size="sm"
              onClick={() => setInvoiceOpen(true)}
              disabled={!selectedProjectId || !profile}
            >
              <Plus className="h-3.5 w-3.5" />
              Create Invoice
            </Button>
          </div>
        }
      />

      {!supabaseReady && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {statusMsg && (
        <div className="mb-4 rounded-lg border border-[#35D6F2]/30 bg-[#35D6F2]/10 p-3 text-xs text-[#35D6F2]">
          {statusMsg}
        </div>
      )}

      {/* Project Selector & Notice */}
      <Card className="p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-4 w-4 text-[#35D6F2]" />
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0D1424] px-3 py-1.5 text-xs text-[#F1F5FC]"
          >
            {projects.length === 0 && <option value="">No authorized projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-[#94A3B8]">
          Financial tracking & risk ledger only — TRUSTFLOW X does not hold or transfer bank funds.
        </span>
      </Card>

      {/* Financial Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <MetricCard
          title="Agreed Budget"
          value={`${agreedBudget.toLocaleString()} ${currency}`}
          subtitle="Contractual ceiling"
          icon={DollarSign}
          tone="cyan"
        />
        <MetricCard
          title="Confirmed Payments"
          value={`${confirmedTotal.toLocaleString()} ${currency}`}
          subtitle="Recorded confirmations"
          icon={CheckCircle2}
          tone="healthy"
        />
        <MetricCard
          title="Pending Obligations"
          value={`${pendingTotal.toLocaleString()} ${currency}`}
          subtitle="Awaiting confirmation"
          icon={Receipt}
          tone="attention"
        />
        <MetricCard
          title="Overdue Amount"
          value={`${overdueTotal.toLocaleString()} ${currency}`}
          subtitle="Past recorded due date"
          icon={AlertTriangle}
          tone={overdueTotal > 0 ? "critical" : "default"}
        />
      </div>

      {/* Chart + Invoice Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Budget vs. Obligations & Confirmed Payments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0D1424",
                      borderColor: "rgba(255,255,255,0.1)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="amount" fill="#35D6F2" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Center</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {invoices.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                No invoices recorded for this project yet.
              </p>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0D1424] p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-[#35D6F2]" />
                    <div>
                      <p className="font-semibold text-[#F1F5FC]">
                        {inv.invoice_number}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        Due {inv.due_date}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[#F1F5FC]">
                      {Number(inv.amount).toLocaleString()} {inv.currency}
                    </span>
                    <Badge variant={inv.status === "PAID" ? "healthy" : "cyan"}>
                      {inv.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Invoice Modal */}
      <Modal
        open={invoiceOpen}
        onClose={() => setInvoiceOpen(false)}
        title="Create Project Invoice"
        description="Configure line items and tax rate; amounts are computed server-safe."
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Invoice Number</label>
              <input
                type="text"
                required
                value={invNumber}
                onChange={(e) => setInvNumber(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Due Date</label>
              <input
                type="date"
                required
                value={invDueDate}
                onChange={(e) => setInvDueDate(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#94A3B8] mb-1">Line Item Description</label>
            <input
              type="text"
              required
              value={invDesc}
              onChange={(e) => setInvDesc(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Amount ({currency})</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Tax Rate (%)</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={invTaxRate}
                onChange={(e) => setInvTaxRate(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3 py-2 text-xs text-[#F1F5FC]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setInvoiceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Issue Invoice</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
