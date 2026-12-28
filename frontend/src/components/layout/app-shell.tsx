"use client";

import React, { useState } from "react";
import { Sidebar } from "./sidebar";
import { TopNav } from "./top-nav";
import { TrustflowAiAssistant } from "@/components/shared/ai-assistant";
import { Info } from "lucide-react";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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

        {/* Demo Mode Indicator */}
        <div className="border-b border-[#35D6F2]/15 bg-[#0D1424]/80 px-4 lg:px-6 py-2">
          <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
            <Info className="h-3.5 w-3.5 text-[#35D6F2] shrink-0" />
            <span>
              <strong className="text-[#35D6F2] font-medium">
                DEMONSTRATION MODE (PART 1 FOUNDATION):
              </strong>{" "}
              All metrics, Project DNA scores, and risk signals shown are simulated
              demonstration data. Live AI/ML models and authentication will be
              connected in upcoming phases.
            </span>
          </div>
        </div>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
        <TrustflowAiAssistant />
      </div>
    </div>
  );
}
