
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  const publicRoutes = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/privacy-policy",
  ];

  const isPublicRoute = publicRoutes.some(
    (route) =>
      pathname === route || pathname.startsWith(`${route}/`)
  );

  const isResetPassword = pathname === "/reset-password";
  const isPrivacyPolicy = pathname === "/privacy-policy";

  const isInstagramCallback =
    pathname === "/api/instagram/callback";

  const isLocalScheduler =
    pathname === "/api/cron/publish";

  const isApiRoute = pathname.startsWith("/api/");

  console.log("Middleware pathname:", pathname);
  console.log("User logged in:", !!user);

  // Unauthenticated API requests receive JSON 401.
  if (
    !user &&
    isApiRoute &&
    !isInstagramCallback &&
    !isLocalScheduler
  ) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      {
        status: 401,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // Redirect unauthenticated users to login.
  if (
    !user &&
    !isPublicRoute &&
    !isInstagramCallback &&
    !isLocalScheduler
  ) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);

    return NextResponse.redirect(loginUrl);
  }

  // Logged-in users should not revisit login/signup/forgot-password.
  // Keep reset-password accessible for Supabase recovery sessions.
  if (
    user &&
    isPublicRoute &&
    !isResetPassword &&
    !isPrivacyPolicy
  ) {
    return NextResponse.redirect(
      new URL("/dashboard", request.url)
    );
  }

  return supabaseResponse;
}
