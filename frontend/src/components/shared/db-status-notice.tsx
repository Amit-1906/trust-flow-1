"use client";

import React from "react";
import type { DbStatus } from "@/lib/supabase/query-status";

/**
 * Shared, honest status notice for module pages. It never invents data and
 * never hides failures: it tells the visitor exactly why a module shows no
 * records (migrations missing / RLS restricted / unexpected error), and
 * renders nothing when queries succeeded.
 */
export function DbStatusNotice({ status }: { status: DbStatus }) {
  if (status === "ok") return null;

  if (status === "migrations_missing") {
    return (
      <div className="mb-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <strong className="font-medium">Database migrations not applied.</strong> The
        Supabase project is reachable, but the required tables do not exist yet
        (PostgREST returned PGRST205 “could not find the table”). This module reads
        real data only — nothing is simulated to fill the gap. Run{" "}
        <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-xs">
          supabase/APPLY_ALL_MIGRATIONS.sql
        </code>{" "}
        in the Supabase SQL Editor (Dashboard → SQL Editor), then reload this page.
      </div>
    );
  }

  if (status === "access_restricted") {
    return (
      <div className="mb-6 rounded-lg border border-[#8875FF]/30 bg-[#8875FF]/10 p-4 text-sm text-[#C4B5FD]">
        <strong className="font-medium">Row Level Security restricted this view.</strong>{" "}
        The query succeeded at the connection level but the current (anonymous or
        unauthorised) role is not allowed to read these rows. Sign in with an
        account that is a member of the project, or run the module under an
        authorised session.
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
      <strong className="font-medium">The live database returned an unexpected error.</strong>{" "}
      This module does not fall back to simulated data — try reloading, and check
      the browser console for the exact Supabase error code.
    </div>
  );
}
