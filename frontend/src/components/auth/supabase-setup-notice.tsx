import React from "react";
import { AlertTriangle } from "lucide-react";

export function SupabaseSetupNotice() {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-300">
            Supabase Authentication Not Configured
          </p>
          <p className="text-amber-200/90 leading-relaxed">
            Live authentication is disabled until{" "}
            <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px]">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            are set in <code className="font-mono">frontend/.env.local</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
