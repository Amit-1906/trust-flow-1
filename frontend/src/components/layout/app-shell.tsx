"use client";

import React, { useState } from "react";
import { Sidebar } from "./sidebar";
import { TopNav } from "./top-nav";
import { TrustflowAiAssistant } from "@/components/shared/ai-assistant";
import { Info } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // With Supabase configured, every module reads the live database and labels
  // its own data source per card — a global "all data is simulated" banner
  // would be false. The banner below is therefore shown ONLY when the
  // Supabase environment variables are missing, which is the one situation
  // where the workspace really does fall back to bundled demonstration data.
  const showDemoBanner = !isSupabaseConfigured();

  return (
    <div className="flex min-h-screen bg-[#080D18] text-[#F1F5FC]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <TopNav onOpenMobileMenu={() => setMobileOpen(true)} />

        {/* Simulated-data notice — only when Supabase is genuinely not configured */}
        {showDemoBanner && (
          <div className="border-b border-[#35D6F2]/15 bg-[#0D1424]/80 px-4 lg:px-6 py-2">
            <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
              <Info className="h-3.5 w-3.5 text-[#35D6F2] shrink-0" />
              <span>
                <strong className="text-[#35D6F2] font-medium">
                  SIMULATED DEMONSTRATION DATA:
                </strong>{" "}
                Supabase is not configured in this build (missing
                NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY), so the
                modules are showing bundled demonstration records instead of live
                database queries. Authentication and the public test mode are fully
                implemented; set the environment variables to switch to live data.
              </span>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
        <TrustflowAiAssistant />
      </div>
    </div>
  );
}
