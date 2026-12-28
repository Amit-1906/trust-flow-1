import {
  ActivityEvent,
  NotificationItem,
  ProjectSummary,
  RiskTrendPoint,
} from "@/types/trustflow";

export const DEMO_METRICS = {
  totalActiveProjects: 18,
  healthyProjects: 12,
  attentionProjects: 4,
  criticalAlerts: 2,
  avgMilestoneProgress: 68,
};

export const DEMO_PROJECTS: ProjectSummary[] = [
  {
    id: "tfx-101",
    name: "Fintech Checkout Core",
    client: "Meridian Pay",
    freelancer: "A. Mercer",
    riskLevel: "critical",
    dnaStabilityScore: 42,
    milestoneProgress: 54,
    dueDate: "2027-01-12",
    budgetUsd: 24500,
    lastActivity: "14m ago",
    deviationSignal: "Commit cadence dropped 64% vs 14-day DNA baseline",
  },
  {
    id: "tfx-102",
    name: "Enterprise Analytics Portal",
    client: "Vanguardia Corp",
    freelancer: "S. Chen",
    riskLevel: "healthy",
    dnaStabilityScore: 94,
    milestoneProgress: 82,
    dueDate: "2027-01-24",
    budgetUsd: 38000,
    lastActivity: "6m ago",
  },
  {
    id: "tfx-103",
    name: "Supply Chain Telemetry API",
    client: "Northstar Logistics",
    freelancer: "R. Patel",
    riskLevel: "attention",
    dnaStabilityScore: 67,
    milestoneProgress: 61,
    dueDate: "2027-01-18",
    budgetUsd: 19200,
    lastActivity: "1h ago",
    deviationSignal: "PR review latency increased 2.4x above normal",
  },
  {
    id: "tfx-104",
    name: "Healthcare Patient Onboarding",
    client: "Clarity Health",
    freelancer: "M. Alvarez",
    riskLevel: "healthy",
    dnaStabilityScore: 91,
    milestoneProgress: 75,
    dueDate: "2027-02-03",
    budgetUsd: 31000,
    lastActivity: "28m ago",
  },
  {
    id: "tfx-105",
    name: "B2B Billing & Escrow Engine",
    client: "Kinetix SaaS",
    freelancer: "D. Okafor",
    riskLevel: "critical",
    dnaStabilityScore: 38,
    milestoneProgress: 40,
    dueDate: "2027-01-09",
    budgetUsd: 29000,
    lastActivity: "4h ago",
    deviationSignal: "Client invoice approval delayed +3 days past pattern",
  },
];

export const DEMO_RISK_TREND: RiskTrendPoint[] = [
  { day: "Mon", stability: 88, deviation: 12, baseline: 85 },
  { day: "Tue", stability: 86, deviation: 14, baseline: 85 },
  { day: "Wed", stability: 81, deviation: 19, baseline: 85 },
  { day: "Thu", stability: 74, deviation: 26, baseline: 85 },
  { day: "Fri", stability: 79, deviation: 21, baseline: 85 },
  { day: "Sat", stability: 83, deviation: 17, baseline: 85 },
  { day: "Sun", stability: 85, deviation: 15, baseline: 85 },
];

export const DEMO_TIMELINE: ActivityEvent[] = [
  {
    id: "evt-1",
    projectId: "tfx-101",
    projectName: "Fintech Checkout Core",
    type: "alert",
    title: "Critical Behavioral Deviation Detected",
    description:
      "Simulated DNA model flagged 64% drop in daily repository & comms cadence.",
    timestamp: "14 mins ago",
    severity: "critical",
  },
  {
    id: "evt-2",
    projectId: "tfx-103",
    projectName: "Supply Chain Telemetry API",
    type: "dna_shift",
    title: "Response Latency Drift",
    description:
      "Average client-freelancer turnaround shifted from 3.2h to 7.8h.",
    timestamp: "1 hour ago",
    severity: "attention",
  },
  {
    id: "evt-3",
    projectId: "tfx-102",
    projectName: "Enterprise Analytics Portal",
    type: "milestone",
    title: "Milestone 3 Verified",
    description:
      "Automated evidence check passed; escrow release scheduled.",
    timestamp: "3 hours ago",
    severity: "healthy",
  },
  {
    id: "evt-4",
    projectId: "tfx-105",
    projectName: "B2B Billing & Escrow Engine",
    type: "recovery",
    title: "Recovery Playbook Staged",
    description:
      "Recommended milestone split & structured check-in prepared for review.",
    timestamp: "4 hours ago",
    severity: "critical",
  },
];

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Critical Risk: Fintech Checkout Core",
    message: "Simulated DNA stability dropped to 42%. Review recovery options.",
    timestamp: "14m ago",
    read: false,
    severity: "critical",
  },
  {
    id: "notif-2",
    title: "Attention: Supply Chain Telemetry API",
    message: "PR review latency exceeded 2.4x baseline.",
    timestamp: "1h ago",
    read: false,
    severity: "attention",
  },
  {
    id: "notif-3",
    title: "Milestone Verified: Enterprise Analytics",
    message: "Milestone 3 evidence package passed.",
    timestamp: "3h ago",
    read: true,
    severity: "healthy",
  },
];
