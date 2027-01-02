/**
 * Temporary public testing mode.
 *
 * When NEXT_PUBLIC_PUBLIC_TEST_MODE === "true":
 *  - the middleware no longer redirects unauthenticated visitors to /login,
 *  - dashboard modules load data with the anonymous (publishable) Supabase
 *    client, subject to Row Level Security.
 *
 * The authentication system itself is untouched: login/register pages, the
 * auth provider, sessions and all write-permission checks keep working.
 * Set the variable to "false" (or remove it) to restore mandatory login.
 */
export function isPublicTestMode(): boolean {
  return process.env.NEXT_PUBLIC_PUBLIC_TEST_MODE === "true";
}
