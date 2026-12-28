"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

export default function LoginPage() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!supabaseReady) {
      setError("Supabase is not configured. Add credentials to .env.local.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    if (data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("auth_user_id", data.user.id)
        .single();

      if (profile && !profile.onboarding_completed) {
        router.push("/onboarding");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F1F5FC] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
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
              Welcome Back to Intelligence.
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8]">
              Your projects. Your trust. Your intelligence.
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

          <form onSubmit={handleSubmit} className="space-y-4">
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
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#94A3B8]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-[#35D6F2] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] text-center text-xs text-[#94A3B8]">
            New to TRUSTFLOW X?{" "}
            <Link
              href="/register"
              className="font-medium text-[#35D6F2] hover:underline"
            >
              Continue to Registration
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
