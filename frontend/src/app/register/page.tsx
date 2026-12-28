"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";
import type { UserRole } from "@/types/auth";
import { cn } from "@/lib/utils";

function getPasswordStrength(pw: string): {
  label: string;
  score: number;
  color: string;
} {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { label: "Weak", score: 25, color: "bg-rose-500" };
  if (score === 2) return { label: "Fair", score: 50, color: "bg-amber-400" };
  if (score === 3) return { label: "Good", score: 75, color: "bg-[#35D6F2]" };
  return { label: "Strong", score: 100, color: "bg-emerald-400" };
}

export default function RegisterPage() {
  const supabaseReady = isSupabaseConfigured();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("CLIENT");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const strength = getPasswordStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!supabaseReady) {
      setError("Supabase is not configured. Add credentials to .env.local.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    const { error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role,
        },
        emailRedirectTo: `${window.location.origin}/onboarding`,
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    setSuccess(
      "Registration successful! Please check your email to verify your account before signing in."
    );
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F1F5FC] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#35D6F2] to-[#8875FF] text-[#080D18]">
            <Shield className="h-5 w-5 stroke-[2.5]" />
          </div>
          <span className="text-base font-bold tracking-wider">
            TRUSTFLOW <span className="text-[#35D6F2]">X</span>
          </span>
        </Link>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D1424] p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-6">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Build Trust Before Projects Begin.
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8]">
              Select your role to initialize your TRUSTFLOW X intelligence
              workspace.
            </p>
          </div>

          {!supabaseReady && (
            <div className="mb-5">
              <SupabaseSetupNotice />
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Account Type Cards */}
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-2">
                Account Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole("CLIENT")}
                  className={cn(
                    "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    role === "CLIENT"
                      ? "border-[#35D6F2] bg-[#35D6F2]/10"
                      : "border-white/10 bg-[#111C30] hover:border-white/20"
                  )}
                >
                  <Briefcase
                    className={cn(
                      "h-4 w-4 mb-2",
                      role === "CLIENT" ? "text-[#35D6F2]" : "text-[#94A3B8]"
                    )}
                  />
                  <p className="text-xs font-semibold text-[#F1F5FC]">
                    I am a Client
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Create & monitor projects
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setRole("FREELANCER")}
                  className={cn(
                    "rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    role === "FREELANCER"
                      ? "border-[#8875FF] bg-[#8875FF]/10"
                      : "border-white/10 bg-[#111C30] hover:border-white/20"
                  )}
                >
                  <UserCheck
                    className={cn(
                      "h-4 w-4 mb-2",
                      role === "FREELANCER"
                        ? "text-[#8875FF]"
                        : "text-[#94A3B8]"
                    )}
                  />
                  <p className="text-xs font-semibold text-[#F1F5FC]">
                    I am a Freelancer
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Deliver & verify milestones
                  </p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Full name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8]/60 focus:border-[#35D6F2]/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8]/60 focus:border-[#35D6F2]/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 pr-10 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8]/60 focus:border-[#35D6F2]/50 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-[#94A3B8] hover:text-[#F1F5FC] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {password && (
                <div className="mt-2 space-y-1">
                  <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={cn("h-full transition-all", strength.color)}
                      style={{ width: `${strength.score}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Strength: <span className="text-[#F1F5FC]">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Confirm password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] placeholder:text-[#94A3B8]/60 focus:border-[#35D6F2]/50 focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={loading || !supabaseReady}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94A3B8]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[#35D6F2] hover:underline"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
