
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publishScheduledReel } from "@/lib/instagram/publish-scheduled-reel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

export async function POST(request: NextRequest) {
  let contentId: string | null = null;
  let userId: string | null = null;
  let claimAcquired = false;

  try {
    // Authenticate the user. This client is required for auth.uid()
    // inside claim_instagram_publication().
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "You must be logged in to retry publishing." },
        { status: 401 }
      );
    }

    userId = user.id;

    const body = await request.json().catch(() => null);
    contentId = typeof body?.contentId === "string" ? body.contentId : null;

    if (!contentId || !isValidUUID(contentId)) {
      return NextResponse.json(
        { success: false, error: "A valid contentId is required." },
        { status: 400 }
      );
    }

    // Atomically verify retry safety and claim this publication.
    // IMPORTANT: Use the authenticated client, not supabaseAdmin.
    const { data: claimed, error: claimError } = await supabase.rpc(
      "claim_instagram_publication",
      {
        p_content_id: contentId,
        p_mode: "retry",
      }
    );

    if (claimError) {
      console.error("Instagram retry claim failed:", claimError);

      return NextResponse.json(
        {
          success: false,
          error: "Could not verify whether this publication is safe to retry.",
        },
        { status: 500 }
      );
    }

    if (claimed !== true) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Retry not allowed. The publication may already be published, may not be marked safe, or may require manual review.",
        },
        { status: 409 }
      );
    }

    claimAcquired = true;

    // The RPC has claimed the publication. Use the admin client only
    // for the server-side publishing workflow and database updates.
    const { data: item, error: itemError } = await supabaseAdmin
      .from("content")
      .select(
        "id, user_id, title, description, storage_key, instagram_container_id"
      )
      .eq("id", contentId)
      .eq("user_id", userId)
      .maybeSingle();

    if (itemError || !item) {
      console.error("Could not load claimed Instagram content:", itemError);

      // Fail closed. Do not release the claim after it has been acquired.
      await supabaseAdmin
        .from("content")
        .update({
          publishing_error: "Retry was claimed but the content could not be loaded. Manual review required.",
        })
        .eq("id", contentId)
        .eq("user_id", userId);

      await supabaseAdmin
        .from("content_publications")
        .update({
          status: "processing",
          retry_safe: false,
          manual_review_required: true,
          error_message:
            "Retry was claimed but the content could not be loaded. Manual review required.",
          updated_at: new Date().toISOString(),
        })
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      return NextResponse.json(
        {
          success: false,
          manualReviewRequired: true,
          error: "The retry was claimed, but the content could not be loaded. Manual review is required.",
        },
        { status: 202 }
      );
    }

    const result = await publishScheduledReel(
      item as Parameters<typeof publishScheduledReel>[0]
    );

    if (result.success) {
      if (!result.mediaId) {
        const message =
          "Instagram reported success, but no media ID was returned. Manual review required.";

        await supabaseAdmin
          .from("content_publications")
          .update({
            status: "processing",
            retry_safe: false,
            manual_review_required: true,
            error_message: message,
            updated_at: new Date().toISOString(),
          })
          .eq("content_id", contentId)
          .eq("user_id", userId)
          .eq("platform", "instagram");

        return NextResponse.json(
          {
            success: false,
            manualReviewRequired: true,
            error: message,
          },
          { status: 202 }
        );
      }

      const publishedAt = new Date().toISOString();

      const { error: publicationUpdateError } = await supabaseAdmin
        .from("content_publications")
        .update({
          status: "published",
          platform_media_id: result.mediaId,
          permalink: result.permalink ?? null,
          published_at: publishedAt,
          retry_safe: false,
          manual_review_required: false,
          error_message: null,
          updated_at: publishedAt,
        })
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      if (publicationUpdateError) {
        console.error(
          "Instagram publication success sync failed:",
          publicationUpdateError
        );

        return NextResponse.json(
          {
            success: true,
            published: true,
            warning:
              "Instagram published the Reel, but the publication record could not be synchronized. Do not retry.",
          },
          { status: 200 }
        );
      }

      return NextResponse.json({
        success: true,
        published: true,
        mediaId: result.mediaId,
        permalink: result.permalink ?? null,
      });
    }

    // An uncertain media_publish result must never become retryable.
    if (result.ambiguous === true || result.retrySafe !== true) {
      const message =
        result.error ||
        "Instagram's publish result is uncertain. Manual review is required.";

      await supabaseAdmin
        .from("content_publications")
        .update({
          status: "processing",
          retry_safe: false,
          manual_review_required: true,
          error_message: message,
          updated_at: new Date().toISOString(),
        })
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      await supabaseAdmin
        .from("content")
        .update({
          publishing_error: message,
        })
        .eq("id", contentId)
        .eq("user_id", userId);

      return NextResponse.json(
        {
          success: false,
          manualReviewRequired: true,
          error: message,
        },
        { status: 202 }
      );
    }

    // Only a publisher-confirmed safe failure is made retryable.
    const failureMessage =
      result.error || "Instagram publishing failed before publication.";

    const { error: contentUpdateError } = await supabaseAdmin
      .from("content")
      .update({
        status: "draft",
        publishing_started_at: null,
        publishing_error: failureMessage,
      })
      .eq("id", contentId)
      .eq("user_id", userId);

    const { error: publicationUpdateError } = await supabaseAdmin
      .from("content_publications")
      .update({
        status: "failed",
        retry_safe: true,
        manual_review_required: false,
        error_message: failureMessage,
        updated_at: new Date().toISOString(),
      })
      .eq("content_id", contentId)
      .eq("user_id", userId)
      .eq("platform", "instagram");

    if (contentUpdateError || publicationUpdateError) {
      console.error("Could not save safe Instagram retry failure:", {
        contentUpdateError,
        publicationUpdateError,
      });

      // If state synchronization failed, fail closed.
      await supabaseAdmin
        .from("content_publications")
        .update({
          status: "processing",
          retry_safe: false,
          manual_review_required: true,
          error_message:
            "Publishing failed, but retry state could not be synchronized. Manual review required.",
          updated_at: new Date().toISOString(),
        })
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      return NextResponse.json(
        {
          success: false,
          manualReviewRequired: true,
          error: "Retry state could not be synchronized. Manual review is required.",
        },
        { status: 202 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        retrySafe: true,
        error: failureMessage,
      },
      { status: 422 }
    );
  } catch (error) {
    console.error("Instagram manual retry route failed:", error);

    // Once claimed, never silently release the claim after an unexpected error.
    if (claimAcquired && contentId && userId) {
      const message =
        "An unexpected error occurred after retry was claimed. Manual review is required.";

      await supabaseAdmin
        .from("content_publications")
        .update({
          status: "processing",
          retry_safe: false,
          manual_review_required: true,
          error_message: message,
          updated_at: new Date().toISOString(),
        })
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      await supabaseAdmin
        .from("content")
        .update({
          publishing_error: message,
        })
        .eq("id", contentId)
        .eq("user_id", userId);
    }

    return NextResponse.json(
      {
        success: false,
        manualReviewRequired: claimAcquired,
        error: claimAcquired
          ? "An unexpected error occurred after retry was claimed. Manual review is required."
          : "An unexpected server error occurred.",
      },
      { status: 500 }
    );
  }
}
