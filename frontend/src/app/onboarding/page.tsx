"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Save,
  Shield,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

const CLIENT_STEPS = [
  "Basic Profile",
  "Professional Info",
  "Project Preferences",
  "Review & Complete",
];

const FREELANCER_STEPS = [
  "Basic Profile",
  "Professional Profile",
  "Work Preferences",
  "Review & Complete",
];

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading, supabaseReady, refreshProfile } = useAuth();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Shared Basic Profile
  const [fullName, setFullName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [country, setCountry] = useState("");
  const [timezone, setTimezone] = useState("UTC");

  // Client fields
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [professionalRole, setProfessionalRole] = useState("");
  const [budgetRange, setBudgetRange] = useState("$5,000 - $25,000");
  const [categories, setCategories] = useState("");
  const [commPreference, setCommPreference] = useState("Daily Async");

  // Freelancer fields
  const [professionalTitle, setProfessionalTitle] = useState("");
  const [skills, setSkills] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("Senior");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [availability, setAvailability] = useState("Full-time (40h/wk)");

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setAvatarUrl(profile.avatar_url || "");
      setCountry(profile.country || "");
      setTimezone(profile.timezone || "UTC");

      if (profile.client_profile) {
        setCompanyName(profile.client_profile.company_name || "");
        setIndustry(profile.client_profile.industry || "");
        setProfessionalRole(profile.client_profile.professional_role || "");
        setBudgetRange(profile.client_profile.budget_range || "$5,000 - $25,000");
        setCategories(
          (profile.client_profile.preferred_categories || []).join(", ")
        );
        setCommPreference(
          profile.client_profile.communication_preference || "Daily Async"
        );
      }

      if (profile.freelancer_profile) {
        setProfessionalTitle(
          profile.freelancer_profile.professional_title || ""
        );
        setSkills((profile.freelancer_profile.skills || []).join(", "));
        setExperienceLevel(
          profile.freelancer_profile.experience_level || "Senior"
        );
        setPortfolioUrl(profile.freelancer_profile.portfolio_url || "");
        setAvailability(
          profile.freelancer_profile.availability || "Full-time (40h/wk)"
        );
        setCategories(
          (profile.freelancer_profile.preferred_categories || []).join(", ")
        );
        setBudgetRange(
          profile.freelancer_profile.budget_range || "$5,000 - $25,000"
        );
      }
    }
  }, [profile]);

  const role = profile?.role || "CLIENT";
  const steps = role === "CLIENT" ? CLIENT_STEPS : FREELANCER_STEPS;

  async function persistProgress(completeOnboarding: boolean) {
    if (!user || !profile) return;
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    setMessage(null);

    await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        avatar_url: avatarUrl.trim() || null,
        country: country.trim() || null,
        timezone: timezone.trim() || null,
        onboarding_completed: completeOnboarding,
      })
      .eq("id", profile.id);

    const parsedCategories = categories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (role === "CLIENT") {
      await supabase
        .from("client_profiles")
        .update({
          company_name: companyName.trim() || null,
          industry: industry.trim() || null,
          professional_role: professionalRole.trim() || null,
          budget_range: budgetRange,
          preferred_categories: parsedCategories,
          communication_preference: commPreference,
        })
        .eq("profile_id", profile.id);
    } else {
      const parsedSkills = skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      await supabase
        .from("freelancer_profiles")
        .update({
          professional_title: professionalTitle.trim() || null,
          skills: parsedSkills,
          experience_level: experienceLevel,
          portfolio_url: portfolioUrl.trim() || null,
          availability,
          preferred_categories: parsedCategories,
          budget_range: budgetRange,
        })
        .eq("profile_id", profile.id);
    }

    await refreshProfile();
    setSaving(false);

    if (completeOnboarding) {
      router.push("/dashboard");
    } else {
      setMessage("Progress saved. You can continue anytime.");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080D18] flex items-center justify-center text-[#94A3B8]">
        <Loader2 className="h-6 w-6 animate-spin text-[#35D6F2]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F1F5FC] px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#35D6F2] to-[#8875FF] text-[#080D18]">
              <Shield className="h-4 w-4 stroke-[2.5]" />
            </div>
            <span className="text-sm font-bold tracking-wider">
              TRUSTFLOW <span className="text-[#35D6F2]">X</span>
            </span>
          </Link>
          <Badge variant={role === "CLIENT" ? "cyan" : "purple"}>
            {role} ONBOARDING
          </Badge>
        </div>

        {!supabaseReady && <SupabaseSetupNotice />}

        {/* Progress Bar */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D1424] p-6 sm:p-8 shadow-2xl">
          <div className="mb-6">
            <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-2">
              <span>
                Step {step + 1} of {steps.length}:{" "}
                <strong className="text-[#F1F5FC]">{steps[step]}</strong>
              </span>
              <span>{Math.round(((step + 1) / steps.length) * 100)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#35D6F2] to-[#8875FF] transition-all duration-300"
                style={{ width: `${((step + 1) / steps.length) * 100}%` }}
              />
            </div>
          </div>

          {message && (
            <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {/* Step 1: Basic Profile */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Profile Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="United States"
                    className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Time Zone
                  </label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="America/New_York"
                    className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Role-specific Professional Info */}
          {step === 1 && role === "CLIENT" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Company or Organization
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Meridian Pay"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Industry
                </label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Fintech / Enterprise SaaS"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Professional Role
                </label>
                <input
                  type="text"
                  value={professionalRole}
                  onChange={(e) => setProfessionalRole(e.target.value)}
                  placeholder="VP of Engineering"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 1 && role === "FREELANCER" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Professional Title
                </label>
                <input
                  type="text"
                  value={professionalTitle}
                  onChange={(e) => setProfessionalTitle(e.target.value)}
                  placeholder="Principal Full-Stack Engineer"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="TypeScript, Next.js, Python, FastAPI"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Experience Level
                  </label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                  >
                    <option value="Mid-Level">Mid-Level</option>
                    <option value="Senior">Senior</option>
                    <option value="Principal / Staff">Principal / Staff</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Preferences */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Preferred Project Categories (comma-separated)
                </label>
                <input
                  type="text"
                  value={categories}
                  onChange={(e) => setCategories(e.target.value)}
                  placeholder="AI Systems, Web Platforms, Fintech APIs"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Typical Project Budget Range
                </label>
                <select
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                >
                  <option value="$1,000 - $5,000">$1,000 - $5,000</option>
                  <option value="$5,000 - $25,000">$5,000 - $25,000</option>
                  <option value="$25,000 - $100,000">$25,000 - $100,000</option>
                  <option value="$100,000+">$100,000+</option>
                </select>
              </div>
              {role === "FREELANCER" && (
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Availability
                  </label>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                  >
                    <option value="Full-time (40h/wk)">Full-time (40h/wk)</option>
                    <option value="Part-time (20h/wk)">Part-time (20h/wk)</option>
                    <option value="Advisory / Sprint">Advisory / Sprint</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Expected Communication Frequency
                </label>
                <select
                  value={commPreference}
                  onChange={(e) => setCommPreference(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                >
                  <option value="Daily Async">Daily Async</option>
                  <option value="Twice Weekly">Twice Weekly</option>
                  <option value="Weekly Milestone Sync">Weekly Milestone Sync</option>
                </select>
              </div>
            </div>
          )}

          {/* Step 4: Review & Complete */}
          {step === 3 && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-white/[0.08] bg-[#111C30] p-4 space-y-2">
                <p className="font-semibold text-[#F1F5FC]">Profile Summary</p>
                <p className="text-[#94A3B8]">
                  Name: <span className="text-[#F1F5FC]">{fullName || "—"}</span>
                </p>
                <p className="text-[#94A3B8]">
                  Role: <span className="text-[#35D6F2]">{role}</span>
                </p>
                <p className="text-[#94A3B8]">
                  Country / TZ:{" "}
                  <span className="text-[#F1F5FC]">
                    {country || "—"} ({timezone})
                  </span>
                </p>
                <p className="text-[#94A3B8]">
                  Budget Range:{" "}
                  <span className="text-[#F1F5FC]">{budgetRange}</span>
                </p>
              </div>
              <p className="text-[#94A3B8]">
                Click <strong>Complete Onboarding</strong> to finalize your
                profile and launch your personalized {role.toLowerCase()}{" "}
                workspace.
              </p>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="mt-8 pt-5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setStep(step - 1)}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                disabled={saving || !supabaseReady}
                onClick={() => persistProgress(false)}
              >
                <Save className="h-3.5 w-3.5" />
                Save & Continue Later
              </Button>
            </div>

            {step < steps.length - 1 ? (
              <Button type="button" onClick={() => setStep(step + 1)}>
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={saving || !supabaseReady}
                onClick={() => persistProgress(true)}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Complete Onboarding
                    <CheckCircle2 className="h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
