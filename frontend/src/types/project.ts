export type ProjectStatus =
  | "Draft"
  | "Active"
  | "Completed"
  | "Paused"
  | "Cancelled";

export type MilestoneStatus =
  | "Not Started"
  | "In Progress"
  | "Submitted"
  | "Under Review"
  | "Revision Requested"
  | "Approved"
  | "Overdue";

export type InvitationStatus =
  | "Pending"
  | "Accepted"
  | "Rejected"
  | "Cancelled"
  | "Expired";

export type PaymentStatus =
  | "Unpaid"
  | "Payment Pending"
  | "Payment Recorded"
  | "Refunded"
  | "Disputed";

export interface ProjectScope {
  objectives?: string;
  deliverables?: string;
  functional_requirements?: string;
  technical_requirements?: string;
  expected_outcomes?: string;
  revision_policy?: string;
}

export interface ProjectRecord {
  id: string;
  client_id: string;
  title: string;
  description: string;
  category: string;
  project_type: string;
  required_skills: string[];
  visibility: string;
  scope: ProjectScope;
  budget: number;
  currency: string;
  payment_structure: string;
  start_date: string;
  expected_end_date: string;
  priority: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface MilestoneRecord {
  id: string;
  project_id: string;
  title: string;
  description: string;
  deliverables: string;
  amount: number;
  deadline: string;
  priority: string;
  status: MilestoneStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface MilestoneSubmissionRecord {
  id: string;
  milestone_id: string;
  submitted_by: string;
  description: string;
  evidence_urls: string[];
  status: "Submitted" | "Revision Requested" | "Approved";
  feedback: string | null;
  submitted_at: string;
}

export interface ProjectEventRecord {
  id: string;
  project_id: string;
  actor_id: string;
  actor_role: "CLIENT" | "FREELANCER";
  event_type: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProjectInvitationRecord {
  id: string;
  project_id: string;
  sender_id: string;
  recipient_id: string;
  invitation_message: string | null;
  status: InvitationStatus;
  expires_at: string;
  created_at: string;
  project?: { title: string; category: string; budget: number; currency: string };
}

export interface PaymentLedgerRecord {
  id: string;
  project_id: string;
  milestone_id: string | null;
  amount: number;
  currency: string;
  payment_status: PaymentStatus;
  recorded_at: string;
}
