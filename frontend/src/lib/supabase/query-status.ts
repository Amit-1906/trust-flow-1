import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Minimal structural shape of a Supabase query result, so the helpers can be
 * used with `{ data, error }` tuples without importing runtime code.
 */
export interface QueryResultLike {
  error: PostgrestError | null;
}

export type DbStatus =
  | "ok" // every query succeeded (even with zero rows)
  | "migrations_missing" // PGRST205 / PGRST202: table not found in schema cache
  | "access_restricted" // 42501 / RLS permission denied
  | "error"; // anything else

/**
 * Classify Supabase query errors so the UI can distinguish:
 *  - the database is genuinely empty (no error, zero rows),
 *  - the SQL migrations have not been applied yet (PGRST205/202),
 *  - Row Level Security denied the read (42501),
 *  - an unexpected error occurred.
 */
export function classifyDbResults(results: QueryResultLike[]): DbStatus {
  let status: DbStatus = "ok";
  for (const r of results) {
    if (!r || !r.error) continue;
    const code = (r.error.code || "").toUpperCase();
    const msg = (r.error.message || "").toLowerCase();
    if (
      code === "PGRST205" ||
      code === "PGRST202" ||
      msg.includes("could not find the table") ||
      msg.includes("schema cache")
    ) {
      // Missing table is the most actionable signal — surface it immediately.
      return "migrations_missing";
    }
    if (code === "42501" || msg.includes("permission denied") || msg.includes("row-level security")) {
      if (status === "ok") status = "access_restricted";
    } else if (status === "ok") {
      status = "error";
    }
  }
  return status;
}
