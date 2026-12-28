export type RiskLevel = "healthy" | "attention" | "critical";

export interface ProjectSummary {
  id: string;
  name: string;
  client: string;
  freelancer: string;
  riskLevel: RiskLevel;
  dnaStabilityScore: number; // 0-100 simulated score
  milestoneProgress: number; // 0-100
  dueDate: string;
  budgetUsd: number;
  lastActivity: string;
  deviationSignal?: string;
}

export interface RiskTrendPoint {
  day: string;
  stability: number;
  deviation: number;
  baseline: number;
}

export interface ActivityEvent {
  id: string;
  projectId: string;
  projectName: string;
  type: "dna_shift" | "milestone" | "payment" | "recovery" | "alert";
  title: string;
  description: string;
  timestamp: string;
  severity: RiskLevel;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  severity: RiskLevel;
}
