
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PublicationStatus = {
  content_id: string;
  platform: string;
  status: string;
  error_message: string | null;
  published_at: string | null;
  platform_media_id: string | null;
  platform_video_id: string | null;
  permalink?: string | null;
};

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const contentId = searchParams.get("contentId");

    // Existing multi-platform records (Facebook and legacy records).
    let platformQuery = supabaseAdmin
      .from("platform_publications")
      .select(
        "content_id, platform, status, error_message, published_at, platform_media_id, platform_video_id"
      )
      .eq("user_id", user.id);

    // Instagram retry-safe publication records.
    let contentQuery = supabaseAdmin
      .from("content_publications")
      .select(
        "content_id, platform, status, error_message, published_at, platform_media_id, permalink"
      )
      .eq("user_id", user.id);

    if (contentId) {
      platformQuery = platformQuery.eq("content_id", contentId);
      contentQuery = contentQuery.eq("content_id", contentId);
    }

    const [
      { data: platformData, error: platformError },
      { data: contentData, error: contentError },
    ] = await Promise.all([platformQuery, contentQuery]);

    if (platformError || contentError) {
      console.error("Publication status query failed:", {
        platformError: platformError?.message,
        contentError: contentError?.message,
      });

      return NextResponse.json(
        { error: "Could not load publication status." },
        { status: 500 }
      );
    }

    // Keep existing platform records, then let content_publications
    // override Instagram because it owns Instagram retry/publish state.
    const merged = new Map<string, PublicationStatus>();

    for (const row of platformData ?? []) {
      const key = `${row.content_id}:${row.platform}`;

      merged.set(key, {
        content_id: row.content_id,
        platform: row.platform,
        status: row.status,
        error_message: row.error_message,
        published_at: row.published_at,
        platform_media_id: row.platform_media_id,
        platform_video_id: row.platform_video_id,
      });
    }

    for (const row of contentData ?? []) {
      if (row.platform !== "instagram") {
        continue;
      }

      const key = `${row.content_id}:${row.platform}`;
      const existing = merged.get(key);

      merged.set(key, {
        content_id: row.content_id,
        platform: row.platform,
        status: row.status,
        error_message: row.error_message,
        published_at: row.published_at,
        platform_media_id: row.platform_media_id,
        platform_video_id: existing?.platform_video_id ?? null,
        permalink: row.permalink,
      });
    }

    return NextResponse.json(
      { publications: Array.from(merged.values()) },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Publication status API failed:", error);

    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}
