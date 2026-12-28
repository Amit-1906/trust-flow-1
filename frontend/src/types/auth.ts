export type UserRole = "CLIENT" | "FREELANCER";

export interface UserProfile {
  id: string;
  auth_user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
  country: string | null;
  timezone: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientProfile {
  profile_id: string;
  company_name: string | null;
  industry: string | null;
  professional_role: string | null;
  budget_range: string | null;
  preferred_categories: string[];
  communication_preference: string | null;
}

export interface FreelancerProfile {
  profile_id: string;
  professional_title: string | null;
  skills: string[];
  experience_level: string | null;
  portfolio_url: string | null;
  availability: string | null;
  preferred_categories: string[];
  budget_range: string | null;
}

export interface FullUserProfile extends UserProfile {
  client_profile?: ClientProfile | null;
  freelancer_profile?: FreelancerProfile | null;
}
