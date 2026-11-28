
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { randomBytes } from "crypto";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/login", request.url)
    );
  }

  const appId = process.env.PINTEREST_APP_ID;
  const redirectUri = process.env.PINTEREST_REDIRECT_URI;

  if (!appId || !redirectUri) {
    return NextResponse.json(
      { error: "Pinterest OAuth configuration is incomplete." },
      { status: 500 }
    );
  }

  const state = randomBytes(32).toString("hex");

  const pinterestUrl = new URL(
    "https://www.pinterest.com/oauth/"
  );

  pinterestUrl.searchParams.set("client_id", appId);
  pinterestUrl.searchParams.set("redirect_uri", redirectUri);
  pinterestUrl.searchParams.set("response_type", "code");
  pinterestUrl.searchParams.set(
    "scope",
    "user_accounts:read,boards:read,pins:read,pins:write"
  );
  pinterestUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(pinterestUrl);

  response.cookies.set("pinterest_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return response;
}
