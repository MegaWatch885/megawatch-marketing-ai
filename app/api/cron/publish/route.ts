
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { publishScheduledReel } from "@/lib/instagram/publish-scheduled-reel";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

const CLAIM_TIMEOUT_MS = 5 * 60 * 1000;

type ClaimedItem = {
  id: string;
  user_id: string;
  title: string | null;
};

export async function POST(request: NextRequest) {
  let claimedItem: ClaimedItem | null = null;

  try {
    // Authenticate the scheduler request.
    const secret = process.env.LOCAL_SCHEDULER_SECRET;

    if (!secret) {
      return NextResponse.json(
        { success: false, error: "Scheduler is not configured." },
        { status: 500 }
      );
    }

    if (request.headers.get("authorization") !== `Bearer ${secret}`) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const now = new Date();
    const nowIso = now.toISOString();

    const staleBefore = new Date(
      now.getTime() - CLAIM_TIMEOUT_MS
    ).toISOString();

    // Find due content candidates. The RPC makes the final atomic
    // decision about whether a publication can be claimed.
    const { data: dueItems, error: queryError } = await supabaseAdmin
      .from("content")
      .select(
        "id, user_id, title, description, status, scheduled_for, storage_key, instagram_container_id, publishing_started_at"
      )
      .eq("status", "scheduled")
      .not("scheduled_for", "is", null)
      .lte("scheduled_for", nowIso)
      .or(
        `publishing_started_at.is.null,publishing_started_at.lt.${staleBefore}`
      )
      .order("scheduled_for", { ascending: true })
      .limit(10);

    if (queryError) {
      console.error("Due-content query failed:", queryError.message);

      return NextResponse.json(
        { success: false, error: "Could not load scheduled content." },
        { status: 500 }
      );
    }

    if (!dueItems?.length) {
      return NextResponse.json({
        success: true,
        checkedAt: nowIso,
        dueCount: 0,
        message: "No eligible scheduled Reels are due.",
      });
    }

    // Process one candidate per invocation.
    for (const item of dueItems) {
      const { data: claimSucceeded, error: claimError } =
        await supabaseAdmin.rpc("claim_instagram_publication", {
          p_content_id: item.id,
          p_mode: "cron",
        });

      if (claimError) {
        console.error(
          "Instagram atomic claim failed:",
          claimError.message
        );

        return NextResponse.json(
          {
            success: false,
            error: "Could not safely claim the Instagram publication.",
          },
          { status: 500 }
        );
      }

      if (claimSucceeded !== true) {
        // Never bypass the atomic claim.
        continue;
      }

      claimedItem = {
        id: item.id,
        user_id: item.user_id,
        title: item.title,
      };

      const result = await publishScheduledReel(item);

      // --------------------------------------------
      // SUCCESS
      // --------------------------------------------
      if (result.success) {
        const publishedAt = new Date().toISOString();

        const { error: syncError } = await supabaseAdmin
          .from("content_publications")
          .update({
            status: "published",
            platform_media_id: result.mediaId ?? null,
            permalink: result.permalink ?? null,
            error_message: null,
            published_at: publishedAt,
            publishing_started_at: null,
            retry_safe: false,
            manual_review_required: false,
            updated_at: publishedAt,
          })
          .eq("content_id", item.id)
          .eq("user_id", item.user_id)
          .eq("platform", "instagram");

        if (syncError) {
          console.error(
            "Could not sync published Instagram job:",
            syncError.message
          );
        }

        claimedItem = null;

        return NextResponse.json({
          success: true,
          contentId: item.id,
          title: item.title,
          published: true,
          mediaId: result.mediaId ?? null,
          permalink: result.permalink ?? null,
          warning: syncError
            ? "Instagram published the Reel, but the publication record needs verification."
            : result.error ?? undefined,
        });
      }

      const errorMessage = result.error ?? "Publishing failed.";
      const failedAt = new Date().toISOString();

      const stillProcessing = errorMessage.includes(
        "still processing the Reel"
      );

      // --------------------------------------------
      // AMBIGUOUS RESULT: MANUAL REVIEW
      // --------------------------------------------
      if (result.ambiguous) {
        const reviewMessage =
          "Instagram's publish result could not be confirmed. Check the Instagram account before retrying.";

        const { error: contentError } = await supabaseAdmin
          .from("content")
          .update({
            publishing_error: reviewMessage,
            publishing_started_at: failedAt,
          })
          .eq("id", item.id)
          .eq("user_id", item.user_id);

        if (contentError) {
          console.error(
            "Could not save ambiguous content result:",
            contentError.message
          );
        }

        const { error: publicationError } = await supabaseAdmin
          .from("content_publications")
          .update({
            status: "processing",
            error_message: reviewMessage,
            publishing_started_at: failedAt,
            retry_safe: false,
            manual_review_required: true,
            updated_at: failedAt,
          })
          .eq("content_id", item.id)
          .eq("user_id", item.user_id)
          .eq("platform", "instagram");

        if (publicationError) {
          console.error(
            "Could not mark publication for manual review:",
            publicationError.message
          );
        }

        claimedItem = null;

        return NextResponse.json({
          success: false,
          contentId: item.id,
          title: item.title,
          published: false,
          ambiguous: true,
          manualReviewRequired: true,
          retrySafe: false,
          error: reviewMessage,
        });
      }

      // --------------------------------------------
      // STILL PROCESSING: CHECK AGAIN LATER
      // --------------------------------------------
      if (stillProcessing) {
        const { error: contentError } = await supabaseAdmin
          .from("content")
          .update({
            publishing_error: errorMessage,
            publishing_started_at: null,
          })
          .eq("id", item.id)
          .eq("user_id", item.user_id)
          .eq("status", "scheduled");

        if (contentError) {
          console.error(
            "Could not reset processing claim:",
            contentError.message
          );
        }

        const { error: publicationError } = await supabaseAdmin
          .from("content_publications")
          .update({
            status: "scheduled",
            error_message: errorMessage,
            publishing_started_at: null,
            retry_safe: false,
            manual_review_required: false,
            updated_at: failedAt,
          })
          .eq("content_id", item.id)
          .eq("user_id", item.user_id)
          .eq("platform", "instagram")
          .eq("status", "processing");

        if (publicationError) {
          console.error(
            "Could not reschedule container status check:",
            publicationError.message
          );
        }

        claimedItem = null;

        return NextResponse.json({
          success: true,
          contentId: item.id,
          title: item.title,
          published: false,
          stillProcessing: true,
          retrySafe: false,
          message: "Instagram is still processing this Reel.",
        });
      }

      // --------------------------------------------
      // DEFINITE FAILURE
      // --------------------------------------------
      // Only the publisher may classify a failure as retry-safe.
      // The route must not infer safety from the error message.
      const retrySafe = result.retrySafe === true;

      const { error: contentError } = await supabaseAdmin
        .from("content")
        .update({
          status: "draft",
          publishing_error: errorMessage,
          publishing_started_at: null,
        })
        .eq("id", item.id)
        .eq("user_id", item.user_id)
        .eq("status", "scheduled");

      if (contentError) {
        console.error(
          "Could not stop failed content from scheduling:",
          contentError.message
        );
      }

      const { error: publicationError } = await supabaseAdmin
        .from("content_publications")
        .update({
          status: "failed",
          error_message: errorMessage,
          publishing_started_at: null,
          retry_safe: retrySafe,
          manual_review_required: !retrySafe,
          updated_at: failedAt,
        })
        .eq("content_id", item.id)
        .eq("user_id", item.user_id)
        .eq("platform", "instagram")
        .eq("status", "processing");

      if (publicationError) {
        console.error(
          "Could not sync failed publication:",
          publicationError.message
        );
      }

      claimedItem = null;

      return NextResponse.json({
        success: false,
        contentId: item.id,
        title: item.title,
        published: false,
        retrySafe,
        manualReviewRequired: !retrySafe,
        error: errorMessage,
      });
    }

    return NextResponse.json({
      success: true,
      checkedAt: nowIso,
      dueCount: dueItems.length,
      skipped: true,
      message:
        "No candidate could be atomically claimed. No publication was attempted.",
    });
  } catch (error) {
    console.error("Scheduler route failed:", error);

    // Fail closed if an unexpected exception happens after claiming.
    if (claimedItem) {
      const reviewAt = new Date().toISOString();

      const reviewMessage =
        "Unexpected scheduler error after claim. Verify Instagram before retrying.";

      const { error: contentError } = await supabaseAdmin
        .from("content")
        .update({
          publishing_error: reviewMessage,
          publishing_started_at: reviewAt,
        })
        .eq("id", claimedItem.id)
        .eq("user_id", claimedItem.user_id);

      if (contentError) {
        console.error(
          "Could not preserve content safety claim:",
          contentError.message
        );
      }

      const { error: publicationError } = await supabaseAdmin
        .from("content_publications")
        .update({
          status: "processing",
          error_message: reviewMessage,
          publishing_started_at: reviewAt,
          retry_safe: false,
          manual_review_required: true,
          updated_at: reviewAt,
        })
        .eq("content_id", claimedItem.id)
        .eq("user_id", claimedItem.user_id)
        .eq("platform", "instagram");

      if (publicationError) {
        console.error(
          "Could not flag publication for manual review:",
          publicationError.message
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: claimedItem
          ? "Unexpected error. The publication is blocked pending manual review."
          : "Unexpected scheduler error.",
      },
      { status: 500 }
    );
  }
}
