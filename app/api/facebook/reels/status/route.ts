
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GRAPH_VERSION = "v26.0";
const PAGE_ID = "1347260108473147";
const FACEBOOK_TIMEOUT_MS = 20_000;

type FacebookStatusResponse = {
  id?: string;
  status?: {
    video_status?: string;
    processing_progress?: number;
    uploading_phase?: { status?: string };
    processing_phase?: { status?: string };
    publishing_phase?: { status?: string };
  };
  error?: {
    message?: string;
  };
};

function normalizeStatus(value?: string) {
  return (value ?? "unknown").trim().toLowerCase();
}

export async function POST(request: Request) {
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

    const body = await request.json().catch(() => null);
    const contentId = body?.contentId;

    if (
      typeof contentId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        contentId
      )
    ) {
      return NextResponse.json(
        { error: "A valid contentId is required." },
        { status: 400 }
      );
    }

    const { data: publication, error: publicationError } =
      await supabaseAdmin
        .from("platform_publications")
        .select(
          "id, platform_video_id, platform_media_id, status, platform_account_id, published_at"
        )
        .eq("user_id", user.id)
        .eq("content_id", contentId)
        .eq("platform", "facebook")
        .maybeSingle();

    if (publicationError) {
      console.error(
        "Facebook publication lookup failed:",
        publicationError.message
      );

      return NextResponse.json(
        { error: "Could not read publication history." },
        { status: 500 }
      );
    }

    if (!publication?.platform_video_id) {
      return NextResponse.json(
        { error: "No Facebook video ID is saved for this content." },
        { status: 404 }
      );
    }

    // A confirmed published record must never be downgraded.
    if (publication.status === "published") {
      return NextResponse.json({
        success: true,
        status: "published",
        videoId: publication.platform_video_id,
        postId: publication.platform_media_id,
        publishedAt: publication.published_at,
        message: "This Facebook Reel is already marked as published.",
      });
    }

    const { data: connection, error: connectionError } =
      await supabaseAdmin
        .from("facebook_connections")
        .select("page_id, page_name, access_token")
        .eq("user_id", user.id)
        .eq("page_id", PAGE_ID)
        .single();

    if (
      connectionError ||
      !connection?.access_token ||
      publication.platform_account_id !== PAGE_ID
    ) {
      return NextResponse.json(
        { error: "Facebook Page connection was not found." },
        { status: 400 }
      );
    }

    const statusUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
        publication.platform_video_id
      )}`
    );

    statusUrl.searchParams.set("fields", "status");

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      FACEBOOK_TIMEOUT_MS
    );

    let facebookResponse: Response;

    try {
      facebookResponse = await fetch(statusUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${connection.access_token}`,
        },
        cache: "no-store",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const facebookData =
      (await facebookResponse.json().catch(() => ({}))) as FacebookStatusResponse;

    if (!facebookResponse.ok || !facebookData.status) {
      console.error(
        "Facebook status check failed:",
        facebookData.error?.message ?? "Missing status data"
      );

      return NextResponse.json(
        {
          error:
            "Facebook status could not be verified. The saved publication status was not changed.",
        },
        { status: 502 }
      );
    }

    const videoStatus = normalizeStatus(
      facebookData.status.video_status
    );

    const uploadingPhase = normalizeStatus(
      facebookData.status.uploading_phase?.status
    );

    const processingPhase = normalizeStatus(
      facebookData.status.processing_phase?.status
    );

    const publishingPhase = normalizeStatus(
      facebookData.status.publishing_phase?.status
    );

    let nextStatus: "processing" | "published" | "failed" =
      "processing";

    const failedPhases = [
      videoStatus,
      uploadingPhase,
      processingPhase,
      publishingPhase,
    ];

    if (failedPhases.some((status) =>
      ["error", "failed"].includes(status)
    )) {
      nextStatus = "failed";
    } else if (
      ["complete", "completed"].includes(publishingPhase)
    ) {
      nextStatus = "published";
    }

    const failedPhase =
      [
        ["video", videoStatus],
        ["upload", uploadingPhase],
        ["processing", processingPhase],
        ["publishing", publishingPhase],
      ].find(([, status]) =>
        ["error", "failed"].includes(status)
      );

    const now = new Date().toISOString();

    const updatePayload: Record<string, unknown> = {
      status: nextStatus,
      platform_video_id: publication.platform_video_id,
      error_message:
        nextStatus === "failed"
          ? `Facebook ${failedPhase?.[0] ?? "video"} phase failed. Status: ${failedPhase?.[1] ?? "unknown"}.`
          : null,
      updated_at: now,
    };

    if (nextStatus === "published") {
      updatePayload.published_at = publication.published_at ?? now;
    }

    // Only update records that are not already published.
    const { data: updatedRows, error: updateError } =
      await supabaseAdmin
        .from("platform_publications")
        .update(updatePayload)
        .eq("id", publication.id)
        .eq("user_id", user.id)
        .eq("platform", "facebook")
        .neq("status", "published")
        .select("id, status, platform_media_id, published_at");

    if (updateError) {
      console.error(
        "Facebook publication status save failed:",
        updateError.message
      );

      return NextResponse.json(
        { error: "Facebook status was fetched but could not be saved." },
        { status: 500 }
      );
    }

    // Another request may have marked it published while this
    // Facebook status request was running.
    const savedPublication = updatedRows?.[0];

    if (!savedPublication) {
      const { data: latestPublication } = await supabaseAdmin
        .from("platform_publications")
        .select("status, platform_media_id, published_at")
        .eq("id", publication.id)
        .eq("user_id", user.id)
        .eq("platform", "facebook")
        .maybeSingle();

      if (latestPublication?.status === "published") {
        return NextResponse.json({
          success: true,
          status: "published",
          videoId: publication.platform_video_id,
          postId: latestPublication.platform_media_id,
          publishedAt: latestPublication.published_at,
          facebookStatus: facebookData.status,
        });
      }

      return NextResponse.json(
        { error: "Publication status changed concurrently. Check again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      status: savedPublication.status,
      pageName: connection.page_name,
      videoId: publication.platform_video_id,
      postId: savedPublication.platform_media_id,
      facebookStatus: facebookData.status,
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error && error.name === "AbortError";

    console.error(
      "Facebook status route error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        error: isTimeout
          ? "Facebook status request timed out. The saved publication status was not changed."
          : "Unexpected error while checking Facebook status.",
      },
      { status: isTimeout ? 504 : 500 }
    );
  }
}
