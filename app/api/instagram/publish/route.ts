
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAuthenticatedInstagramConnection } from "@/lib/instagram/get-authenticated-connection";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

type InstagramApiResponse = {
  id?: string;
  status_code?: string;
  permalink?: string;
  error?: {
    message?: string;
    type?: string;
    code?: number;
  };
};

const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function apiError(
  message: string,
  status: number,
  extra: Record<string, unknown> = {}
) {
  return NextResponse.json(
    { success: false, error: message, ...extra },
    { status }
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  let claimAcquired = false;
  let containerCreationStarted = false;
  let publishMarkerAttempted = false;
  let publishRequestStarted = false;

  let contentId = "";
  let userId = "";

  try {
    // 1. Authenticate the user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError("Please log in first.", 401);
    }

    userId = user.id;

    // 2. Validate request data.
    const body = await request.json().catch(() => null);

    contentId =
      typeof body?.contentId === "string" ? body.contentId.trim() : "";

    const caption =
      typeof body?.caption === "string" ? body.caption.trim() : "";

    if (!UUID_REGEX.test(contentId)) {
      return apiError("A valid contentId is required.", 400);
    }

    // 3. Load content belonging to the signed-in user.
    const { data: content, error: contentError } = await supabase
      .from("content")
      .select(
        "id, user_id, title, description, storage_key, status, instagram_container_id"
      )
      .eq("id", contentId)
      .eq("user_id", user.id)
      .single();

    if (contentError || !content) {
      return apiError("Content not found.", 404);
    }

    if (!content.storage_key) {
      return apiError("This content has no uploaded video.", 400);
    }

    if (content.status === "published") {
      return apiError(
        "This content is already marked as published. Check Instagram before taking further action.",
        409
      );
    }

    // 4. Load the caption before acquiring the publishing claim.
    const { data: aiContent, error: aiError } = await supabaseAdmin
      .from("content_ai")
      .select("caption_1, hashtags, cta")
      .eq("content_id", content.id)
      .maybeSingle();

    if (aiError) {
      console.error("Could not load AI caption:", aiError.message);

      return apiError(
        "Could not load AI-generated caption and hashtags.",
        500
      );
    }

    const aiCaption =
      typeof aiContent?.caption_1 === "string"
        ? aiContent.caption_1.trim()
        : "";

    const rawHashtags = aiContent?.hashtags;

    const hashtagText = Array.isArray(rawHashtags)
      ? rawHashtags
        .filter((tag): tag is string => typeof tag === "string")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .map((tag) => {
          const cleanTag = tag.replace(/^#+/, "").replace(/\s+/g, "");
          return cleanTag ? `#${cleanTag}` : "";
        })
        .filter(Boolean)
        .join(" ")
      : typeof rawHashtags === "string"
        ? rawHashtags
          .split(/\s+/)
          .map((tag) => tag.trim())
          .filter(Boolean)
          .map((tag) => {
            const cleanTag = tag
              .replace(/^#+/, "")
              .replace(/[^\p{L}\p{N}_]/gu, "");

            return cleanTag ? `#${cleanTag}` : "";
          })
          .filter(Boolean)
          .join(" ")
        : "";

    const aiCta =
      typeof aiContent?.cta === "string"
        ? aiContent.cta.trim()
        : "";

    const baseCaption =
      caption ||
      aiCaption ||
      content.description?.trim() ||
      content.title ||
      "";

    const captionWithoutExistingHashtags = hashtagText
      ? baseCaption
        .split(/\s+/)
        .filter(
          (part: string) => !/^#[\p{L}\p{N}_]+$/u.test(part)
        )
        .join(" ")
        .trim()
      : baseCaption;

    const finalCaption = [
      captionWithoutExistingHashtags,
      hashtagText,
      aiCta,
    ]
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (!finalCaption) {
      return apiError(
        "No caption is available. Generate an AI caption before publishing.",
        400
      );
    }

    // 5. Validate the Instagram connection before acquiring the claim.
    const {
      connection,
      error: connectionError,
      status: connectionStatus,
    } = await getAuthenticatedInstagramConnection();

    if (!connection) {
      return apiError(
        connectionError || "Instagram account is not connected.",
        connectionStatus
      );
    }

    const graphBase = "https://graph.instagram.com/v25.0";
    const token = connection.access_token;
    const instagramUserId = connection.instagram_user_id;

    // Helper: preserve the claim and require manual review.
    const markManualReview = async (
      message: string,
      publishMayHaveStarted: boolean
    ) => {
      const now = new Date().toISOString();

      const contentResult = await supabaseAdmin
        .from("content")
        .update({
          publishing_error: message,
        })
        .eq("id", contentId)
        .eq("user_id", userId)
        .neq("status", "published");

      if (contentResult.error) {
        console.error(
          "Could not save manual-review content state:",
          contentResult.error.message
        );
      }

      const publicationUpdate: Record<string, unknown> = {
        status: "processing",
        retry_safe: false,
        manual_review_required: true,
        error_message: message,
        updated_at: now,
      };

      if (publishMayHaveStarted) {
        publicationUpdate.publish_request_started_at = now;
      }

      const publicationResult = await supabaseAdmin
        .from("content_publications")
        .update(publicationUpdate)
        .eq("content_id", contentId)
        .eq("user_id", userId)
        .eq("platform", "instagram");

      if (publicationResult.error) {
        console.error(
          "Could not save manual-review publication state:",
          publicationResult.error.message
        );
      }
    };

    // Helper: release only a confirmed pre-publish failure.
    const releaseSafeFailure = async (message: string) => {
      const { data, error } = await supabaseAdmin.rpc(
        "finish_manual_instagram_failure",
        {
          p_content_id: contentId,
          p_user_id: userId,
          p_error_message: message,
        }
      );

      if (error || data !== true) {
        console.error("Safe Instagram claim release failed:", {
          message: error?.message,
          released: data,
        });

        await markManualReview(
          "The publishing attempt could not be safely released. Manual review is required.",
          false
        );

        return false;
      }

      claimAcquired = false;
      return true;
    };

    // 6. Atomically claim this content for manual Instagram publishing.
    const { data: claimed, error: claimError } = await supabase.rpc(
      "claim_manual_instagram_publication",
      {
        p_content_id: contentId,
      }
    );

    if (claimError) {
      console.error("Instagram publishing claim failed:", claimError.message);
      return apiError("Could not safely claim this content for publishing.", 500);
    }

    if (claimed !== true) {
      return apiError(
        "This content is already publishing, published, or otherwise unavailable for manual publishing. Check its publication status before trying again.",
        409
      );
    }

    claimAcquired = true;

    // 7. Reuse a saved container or create a new one.
    let containerId = content.instagram_container_id;

    if (!containerId) {
      const { data: signedUrlData, error: signedUrlError } =
        await supabaseAdmin.storage
          .from("content-media")
          .createSignedUrl(content.storage_key, 60 * 60);

      if (signedUrlError || !signedUrlData?.signedUrl) {
        console.error("Could not create Instagram video URL.");

        await releaseSafeFailure(
          "Could not prepare the video for Instagram publishing."
        );

        return apiError(
          "Could not prepare the video for publishing.",
          500
        );
      }

      // From this point, an external container may be created.
      // Any ambiguous outcome must fail closed.
      containerCreationStarted = true;

      const containerResponse = await fetch(
        `${graphBase}/${encodeURIComponent(instagramUserId)}/media`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            media_type: "REELS",
            video_url: signedUrlData.signedUrl,
            caption: finalCaption,
          }),
          cache: "no-store",
        }
      );

      const container =
        (await containerResponse.json()) as InstagramApiResponse;

      if (!containerResponse.ok || !container.id) {
        const message =
          container.error?.message ||
          "Instagram did not confirm Reel container creation.";

        console.error("Instagram container creation was not confirmed:", {
          status: containerResponse.status,
          message,
        });

        await markManualReview(
          `${message} Verify the Instagram container before attempting another publish.`,
          false
        );

        return apiError(
          "Instagram did not confirm container creation. Manual review is required before retrying.",
          502,
          { manualReviewRequired: true }
        );
      }

      containerId = container.id;

      // Persist the container ID before checking its status.
      const { error: containerSaveError } = await supabaseAdmin
        .from("content")
        .update({
          instagram_container_id: containerId,
        })
        .eq("id", content.id)
        .eq("user_id", user.id);

      if (containerSaveError) {
        console.error(
          "Could not save Instagram container ID:",
          containerSaveError.message
        );

        await markManualReview(
          "Instagram created a container, but its ID could not be saved. Verify the container before retrying.",
          false
        );

        return apiError(
          "Could not save the Instagram processing ID. Manual review is required before retrying.",
          500,
          { manualReviewRequired: true }
        );
      }
    }

    // 8. Wait for Instagram to process the video.
    let statusCode = "";

    for (let attempt = 0; attempt < 15; attempt++) {
      if (attempt > 0) {
        await wait(4000);
      }

      const statusUrl = new URL(
        `${graphBase}/${encodeURIComponent(containerId)}`
      );

      statusUrl.searchParams.set("fields", "status_code");

      const statusResponse = await fetch(statusUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const statusData =
        (await statusResponse.json()) as InstagramApiResponse;

      if (!statusResponse.ok) {
        const message =
          statusData.error?.message ||
          "Could not check Instagram Reel processing status.";

        console.error("Instagram status check failed:", {
          status: statusResponse.status,
          message,
        });

        await markManualReview(
          `${message} Verify the existing container before attempting another publish.`,
          false
        );

        return apiError(
          "Could not confirm Reel processing status. Manual review is required before retrying.",
          502,
          { manualReviewRequired: true, containerId }
        );
      }

      statusCode = statusData.status_code || "";

      console.log("Instagram container status:", {
        statusCode,
      });

      if (statusCode === "FINISHED") {
        break;
      }

      if (statusCode === "ERROR" || statusCode === "EXPIRED") {
        // Clear the failed container before releasing the claim.
        const { error: clearContainerError } = await supabaseAdmin
          .from("content")
          .update({
            instagram_container_id: null,
          })
          .eq("id", content.id)
          .eq("user_id", user.id);

        if (clearContainerError) {
          console.error(
            "Could not clear failed Instagram container:",
            clearContainerError.message
          );

          await markManualReview(
            `Instagram container status is ${statusCode}, but its saved ID could not be cleared.`,
            false
          );

          return apiError(
            "The failed container could not be cleared. Manual review is required.",
            500,
            { manualReviewRequired: true, containerId, statusCode }
          );
        }

        await releaseSafeFailure(
          `Instagram Reel processing failed with status ${statusCode}.`
        );

        return apiError(
          `Instagram Reel processing status: ${statusCode}. You may try again after checking the content.`,
          422,
          { containerId, statusCode }
        );
      }
    }

    // Do not publish until Instagram reports FINISHED.
    if (statusCode !== "FINISHED") {
      await markManualReview(
        "Instagram did not finish processing within the allowed wait period. Verify the container status before retrying.",
        false
      );

      return NextResponse.json(
        {
          success: false,
          processing: true,
          manualReviewRequired: true,
          containerId,
          statusCode: statusCode || "IN_PROGRESS",
          error:
            "Instagram is still processing this Reel. Do not submit another publish request. Verify its status before retrying.",
        },
        { status: 202 }
      );
    }

    // 9. Persist the publish-start marker BEFORE calling media_publish.
    const publishStartedAt = new Date().toISOString();

    publishMarkerAttempted = true;

    const { data: markerRow, error: markerError } = await supabaseAdmin
      .from("content_publications")
      .update({
        publish_request_started_at: publishStartedAt,
        retry_safe: false,
        manual_review_required: false,
        updated_at: publishStartedAt,
      })
      .eq("content_id", contentId)
      .eq("user_id", userId)
      .eq("platform", "instagram")
      .eq("status", "processing")
      .select("id")
      .maybeSingle();

    if (markerError || !markerRow) {
      console.error(
        "Could not persist Instagram publish-start marker:",
        markerError?.message ||
        "No matching Instagram publication row was updated."
      );

      await markManualReview(
        "Could not confirm the durable publish-start marker. Do not submit another publish request until the publication record is checked.",
        true
      );

      return apiError(
        "Could not safely start Instagram publishing. Manual review is required.",
        500,
        { manualReviewRequired: true }
      );
    }

    // The marker is durable. From this exact point onward,
    // any uncertain result must be treated as potentially published.
    publishRequestStarted = true;

    const publishResponse = await fetch(
      `${graphBase}/${encodeURIComponent(instagramUserId)}/media_publish`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          creation_id: containerId,
        }),
        cache: "no-store",
      }
    );

    const published =
      (await publishResponse.json()) as InstagramApiResponse;

    if (!publishResponse.ok || !published.id) {
      const message =
        published.error?.message ||
        "Instagram did not confirm publication.";

      console.error("Instagram publish result was not confirmed:", {
        status: publishResponse.status,
        message,
      });

      await markManualReview(
        `${message} The publish request started, so verify Instagram before taking further action.`,
        true
      );

      return apiError(
        "Instagram did not confirm publication. Do not retry until you verify the Reel on Instagram.",
        202,
        {
          containerId,
          manualReviewRequired: true,
        }
      );
    }

    // 10. Fetch the published Reel permalink (best effort).
    let permalink: string | null = null;

    try {
      const mediaUrl = new URL(
        `${graphBase}/${encodeURIComponent(published.id)}`
      );

      mediaUrl.searchParams.set("fields", "id,permalink");

      const mediaResponse = await fetch(mediaUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const mediaData =
        (await mediaResponse.json()) as InstagramApiResponse;

      if (mediaResponse.ok && mediaData.permalink) {
        permalink = mediaData.permalink;
      } else {
        console.warn("Published Reel permalink was unavailable.");
      }
    } catch {
      console.warn("Could not retrieve the Instagram permalink.");
    }

    // 11. Synchronize both publication records after confirmed success.
    const publishedAt = new Date().toISOString();

    const { error: contentUpdateError } = await supabaseAdmin
      .from("content")
      .update({
        status: "published",
        published_at: publishedAt,
        instagram_media_id: published.id,
        permalink,
        publishing_started_at: null,
        publishing_error: null,
      })
      .eq("id", contentId)
      .eq("user_id", userId);

    const { error: publicationUpdateError } = await supabaseAdmin
      .from("content_publications")
      .update({
        status: "published",
        platform_media_id: published.id,
        permalink,
        published_at: publishedAt,
        publishing_started_at: null,
        retry_safe: false,
        manual_review_required: false,
        error_message: null,
        updated_at: publishedAt,
      })
      .eq("content_id", contentId)
      .eq("user_id", userId)
      .eq("platform", "instagram");

    if (contentUpdateError || publicationUpdateError) {
      console.error("Instagram publication synchronization failed:", {
        contentError: contentUpdateError?.message,
        publicationError: publicationUpdateError?.message,
        instagramMediaId: published.id,
      });

      await markManualReview(
        "Instagram confirmed publication, but the database records could not both be synchronized. Do not publish this Reel again.",
        true
      );

      return NextResponse.json(
        {
          success: true,
          warning:
            "Instagram published the Reel, but its database records need manual review. Do not publish it again.",
          instagramMediaId: published.id,
          permalink,
          manualReviewRequired: true,
        },
        { status: 200 }
      );
    }

    claimAcquired = false;

    return NextResponse.json({
      success: true,
      message: "Instagram confirmed that the Reel was published.",
      instagramMediaId: published.id,
      permalink,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown Instagram publishing error.";

    console.error("Instagram publishing request failed:", message);

    if (claimAcquired && contentId && userId) {
      // Any ambiguous container-creation outcome or publish-marker attempt
      // must fail closed. Do not release it as retry-safe.
      if (
        containerCreationStarted ||
        publishMarkerAttempted ||
        publishRequestStarted
      ) {
        const now = new Date().toISOString();

        const { error: contentStateError } = await supabaseAdmin
          .from("content")
          .update({
            publishing_error:
              "An unexpected error occurred during Instagram publishing. Verify Instagram before retrying.",
          })
          .eq("id", contentId)
          .eq("user_id", userId)
          .neq("status", "published");

        const publicationUpdate: Record<string, unknown> = {
          status: "processing",
          retry_safe: false,
          manual_review_required: true,
          error_message:
            "An unexpected error occurred during Instagram publishing. Verify Instagram before retrying.",
          updated_at: now,
        };

        if (publishMarkerAttempted || publishRequestStarted) {
          publicationUpdate.publish_request_started_at = now;
        }

        const { error: publicationStateError } = await supabaseAdmin
          .from("content_publications")
          .update(publicationUpdate)
          .eq("content_id", contentId)
          .eq("user_id", userId)
          .eq("platform", "instagram");

        if (contentStateError || publicationStateError) {
          console.error("Could not fully save manual-review state:", {
            contentError: contentStateError?.message,
            publicationError: publicationStateError?.message,
          });
        }
      } else {
        // No external container creation or publish request was started.
        const { data: released, error: releaseError } =
          await supabaseAdmin.rpc("finish_manual_instagram_failure", {
            p_content_id: contentId,
            p_user_id: userId,
            p_error_message:
              "Instagram publishing stopped before an external container or publish request was started.",
          });

        if (releaseError || released !== true) {
          console.error(
            "Could not safely release the Instagram publishing claim:",
            releaseError?.message || "The release RPC did not confirm a successful release."
          );

          await supabaseAdmin
            .from("content_publications")
            .update({
              status: "processing",
              retry_safe: false,
              manual_review_required: true,
              error_message:
                "The publishing claim could not be safely released. Manual review is required.",
              updated_at: new Date().toISOString(),
            })
            .eq("content_id", contentId)
            .eq("user_id", userId)
            .eq("platform", "instagram");

          await supabaseAdmin
            .from("content")
            .update({
              publishing_error:
                "The publishing claim could not be safely released. Manual review is required.",
            })
            .eq("id", contentId)
            .eq("user_id", userId);
        }
      }
    }

    return apiError("Unexpected publishing error.", 500);
  }
}
