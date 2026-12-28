"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { SupabaseSetupNotice } from "@/components/auth/supabase-setup-notice";

export default function ForgotPasswordPage() {
  const supabaseReady = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) return;

    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    if (resetError) {
      setError(resetError.message);
    } else {
      setSent(true);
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
          <h1 className="text-xl font-bold tracking-tight text-center">
            Reset Your Password
          </h1>
          <p className="mt-1.5 text-xs text-[#94A3B8] text-center mb-6">
            Enter your email and we will send a secure password recovery link.
          </p>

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

          {sent ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                If an account exists for {email}, a password reset link has been
                sent.
              </span>
            </div>
          ) : (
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
                  className="w-full rounded-lg border border-white/10 bg-[#111C30] px-3.5 py-2.5 text-sm text-[#F1F5FC] focus:border-[#35D6F2]/50 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={loading || !supabaseReady}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Send Reset Link"
                )}
              </Button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#F1F5FC]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
