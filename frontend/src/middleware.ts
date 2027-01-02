import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isPublicTestMode } from "@/lib/public-test-mode";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/projects",
  "/project-dna",
  "/failure-radar",
  "/digital-twin",
  "/evidence-intelligence",
  "/autonomous-recovery",
  "/project-rescue-center",
  "/trust-analytics",
  "/financial-protection",
  "/project-black-box",
  "/settings",
];

export async function middleware(request: NextRequest) {
  // Temporary public testing mode: allow anonymous access to all routes.
  // Authentication stays fully intact; set NEXT_PUBLIC_PUBLIC_TEST_MODE to
  // "false" to restore the mandatory-login redirects below.
  if (isPublicTestMode()) {
    return NextResponse.next();
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isProtected && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  // Node.js runtime: the Edge runtime is not supported when deploying
  // through Vercel Services (multi-service vercel.json). Logic is unchanged.
  runtime: "nodejs",
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
