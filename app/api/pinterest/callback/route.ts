
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PinterestTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  scope?: string;
  message?: string;
};

type PinterestUser = {
  username?: string;
  id?: string;
};

function redirectToDashboard(
  request: NextRequest,
  status: string
) {
  const url = new URL("/dashboard", request.url);
  url.searchParams.set("pinterest", status);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const returnedState = params.get("state");
  const savedState = request.cookies.get(
    "pinterest_oauth_state"
  )?.value;

  const clearState = (response: NextResponse) => {
    response.cookies.set("pinterest_oauth_state", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  };

  if (!user) {
    return clearState(
      NextResponse.redirect(new URL("/login", request.url))
    );
  }

  if (
    !savedState ||
    !returnedState ||
    savedState !== returnedState
  ) {
    return clearState(
      redirectToDashboard(request, "state_error")
    );
  }

  if (params.get("error") || !code) {
    return clearState(
      redirectToDashboard(request, "cancelled")
    );
  }

  const appId = process.env.PINTEREST_APP_ID;
  const appSecret = process.env.PINTEREST_APP_SECRET;
  const redirectUri = process.env.PINTEREST_REDIRECT_URI;

  if (!appId || !appSecret || !redirectUri) {
    console.error("Pinterest OAuth configuration is incomplete.");
    return clearState(
      redirectToDashboard(request, "config_error")
    );
  }

  try {
    const credentials = Buffer.from(
      `${appId}:${appSecret}`
    ).toString("base64");

    const tokenResponse = await fetch(
      "https://api.pinterest.com/v5/oauth/token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
        }).toString(),
        cache: "no-store",
      }
    );

    const tokens =
      (await tokenResponse.json()) as PinterestTokenResponse;

    if (!tokenResponse.ok || !tokens.access_token) {
      console.error(
        "Pinterest token exchange failed:",
        tokens.message ?? "No access token returned"
      );
      return clearState(
        redirectToDashboard(request, "token_error")
      );
    }

    const profileResponse = await fetch(
      "https://api.pinterest.com/v5/user_account",
      {
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
        },
        cache: "no-store",
      }
    );

    if (!profileResponse.ok) {
      console.error("Pinterest profile lookup failed.");
      return clearState(
        redirectToDashboard(request, "profile_error")
      );
    }

    const profile =
      (await profileResponse.json()) as PinterestUser;

    if (!profile.id) {
      return clearState(
        redirectToDashboard(request, "profile_error")
      );
    }

    const now = Date.now();

    const expiresAt =
      tokens.expires_in != null
        ? new Date(now + tokens.expires_in * 1000).toISOString()
        : null;

    const refreshExpiresAt =
      tokens.refresh_token_expires_in != null
        ? new Date(
            now + tokens.refresh_token_expires_in * 1000
          ).toISOString()
        : null;

    const { error: saveError } = await supabaseAdmin
      .from("pinterest_connections")
      .upsert(
        {
          user_id: user.id,
          pinterest_user_id: String(profile.id),
          username: profile.username ?? null,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token ?? null,
          token_expires_at: expiresAt,
          refresh_token_expires_at: refreshExpiresAt,
          scopes: tokens.scope
            ? tokens.scope.split(/[,\s]+/).filter(Boolean)
            : [],
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (saveError) {
      console.error(
        "Pinterest connection save failed:",
        saveError.message
      );
      return clearState(
        redirectToDashboard(request, "save_error")
      );
    }

    return clearState(
      redirectToDashboard(request, "connected")
    );
  } catch (error) {
    console.error(
      "Pinterest OAuth callback failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return clearState(
      redirectToDashboard(request, "connection_error")
    );
  }
}
