
import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { canSafelyRetryInstagramFailure } from "./retry-safety";

const GRAPH_API = "https://graph.instagram.com/v25.0";

type ScheduledContent = {
  id: string;
  user_id: string;
  title: string | null;
  description?: string | null;
  storage_key: string | null;
  instagram_container_id: string | null;
};

type PublishResult = {
  success: boolean;
  permalink?: string;
  mediaId?: string;
  error?: string;
  ambiguous?: boolean;
  retrySafe?: boolean;
};

type PublicationUpdate = {
  status: "published" | "failed" | "processing";
  platform_media_id?: string | null;
  permalink?: string | null;
  error_message?: string | null;
  published_at?: string | null;
  publishing_started_at?: string | null;
  retry_safe?: boolean;
  manual_review_required?: boolean;
};

async function graphRequest(
  url: string,
  init?: RequestInit
): Promise<Record<string, unknown>> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof body?.error === "object" &&
        body.error !== null &&
        "message" in body.error
        ? String(body.error.message)
        : `Instagram API returned HTTP ${response.status}`;

    throw new Error(message);
  }

  return body as Record<string, unknown>;
}


async function updateInstagramPublication(
  contentId: string,
  userId: string,
  values: PublicationUpdate
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from("content_publications")
    .update({
      ...values,
      updated_at: new Date().toISOString(),
    })
    .eq("content_id", contentId)
    .eq("user_id", userId)
    .eq("platform", "instagram");

  if (error) {
    console.error(
      "Could not sync Instagram publication:",
      error.message
    );
    return false;
  }

  return true;
}

async function markManualReview(
  item: ScheduledContent,
  message: string
): Promise<void> {
  // Do not change content status or clear its claim here.
  // Instagram may already have published the Reel.
  const { error: contentError } = await supabaseAdmin
    .from("content")
    .update({
      publishing_error: message,
    })
    .eq("id", item.id)
    .eq("user_id", item.user_id);

  if (contentError) {
    console.error(
      "Could not save manual-review content error:",
      contentError.message
    );
  }

  await updateInstagramPublication(item.id, item.user_id, {
    status: "processing",
    error_message: message,
    retry_safe: false,
    manual_review_required: true,
  });
}

export async function publishScheduledReel(
  item: ScheduledContent
): Promise<PublishResult> {
  // Once media_publish starts, an exception can mean that Instagram
  // accepted the request even if our server never received its response.
  let publishRequestStarted = false;

  // A container was created but its ID could not be saved.
  // Keep this separate from ordinary pre-publish failures.
  let containerSaveFailed = false;

  try {
    if (!item.storage_key) {
      throw new Error("This Reel has no video file.");
    }

    const {
      data: connection,
      error: connectionError,
    } = await supabaseAdmin
      .from("instagram_connections")
      .select(
        "instagram_user_id, access_token, token_expires_at"
      )
      .eq("user_id", item.user_id)
      .maybeSingle();

    if (connectionError) {
      throw new Error("Could not load the Instagram connection.");
    }

    if (
      !connection?.instagram_user_id ||
      !connection?.access_token
    ) {
      throw new Error(
        "No Instagram connection is available for this user."
      );
    }

    if (
      connection.token_expires_at &&
      new Date(connection.token_expires_at).getTime() <= Date.now()
    ) {
      throw new Error(
        "The Instagram access token has expired. Reconnect Instagram."
      );
    }

    const instagramUserId = connection.instagram_user_id;
    const accessToken = connection.access_token;

    const { data: ai, error: aiError } = await supabaseAdmin
      .from("content_ai")
      .select("caption_1, hashtags, cta")
      .eq("content_id", item.id)
      .maybeSingle();

    if (aiError) {
      throw new Error("Could not load the saved caption.");
    }

    const captionParts = [
      ai?.caption_1 || item.description || item.title || "",
      ai?.hashtags || "",
      ai?.cta || "",
    ].filter(Boolean);

    const caption = captionParts
      .join("\n\n")
      .trim()
      .slice(0, 2200);

    const { data: signedVideo, error: signedUrlError } =
      await supabaseAdmin.storage
        .from("content-media")
        .createSignedUrl(item.storage_key, 60 * 60);

    if (signedUrlError || !signedVideo?.signedUrl) {
      throw new Error("Could not create a temporary video URL.");
    }

    // Reuse a previously saved container when possible.
    let containerId = item.instagram_container_id;

    if (!containerId) {
      const form = new URLSearchParams({
        media_type: "REELS",
        video_url: signedVideo.signedUrl,
        caption,
        access_token: accessToken,
      });

      const container = await graphRequest(
        `${GRAPH_API}/${instagramUserId}/media`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: form,
          signal: AbortSignal.timeout(25_000),
        }
      );

      if (typeof container.id !== "string") {
        throw new Error(
          "Instagram did not return a Reel container ID."
        );
      }

      containerId = container.id;

      // Persist the container immediately for subsequent status checks.
      const { error: saveContainerError } = await supabaseAdmin
        .from("content")
        .update({
          instagram_container_id: containerId,
          publishing_error: null,
        })
        .eq("id", item.id)
        .eq("user_id", item.user_id);

      if (saveContainerError) {
        containerSaveFailed = true;

        throw new Error(
          "The Instagram container was created, but its ID could not be saved. Manual review is required before retrying."
        );
      }
    }

    // Check the container's processing state.
    let ready = false;

    for (let attempt = 0; attempt < 8; attempt++) {
      const status = await graphRequest(
        `${GRAPH_API}/${containerId}?fields=status_code&access_token=${encodeURIComponent(
          accessToken
        )}`,
        {
          signal: AbortSignal.timeout(15_000),
        }
      );

      if (status.status_code === "FINISHED") {
        ready = true;
        break;
      }

      if (
        status.status_code === "ERROR" ||
        status.status_code === "EXPIRED"
      ) {
        // The old container cannot be reused. Clear it so a future,
        // explicitly approved retry can create a fresh container.
        const { error: clearContainerError } = await supabaseAdmin
          .from("content")
          .update({
            instagram_container_id: null,
          })
          .eq("id", item.id)
          .eq("user_id", item.user_id);

        if (clearContainerError) {
          throw new Error(
            "The Instagram container failed and could not be cleared. Manual review is required."
          );
        }

        throw new Error(
          `Instagram container status: ${String(status.status_code)}. A new container is required.`
        );
      }

      await updateInstagramPublication(item.id, item.user_id, {
        status: "processing",
        error_message: "Instagram is still processing the Reel.",
        retry_safe: false,
        manual_review_required: false,
      });

      // Let the next scheduler run continue checking the container.
      return {
        success: false,
        retrySafe: false,
        error:
          "Instagram is still processing the Reel. Check its status again later.",
      };
    }

    if (!ready) {
      await updateInstagramPublication(item.id, item.user_id, {
        status: "processing",
        error_message: "Instagram is still processing the Reel.",
        retry_safe: false,
        manual_review_required: false,
      });

      return {
        success: false,
        retrySafe: false,
        error:
          "Instagram is still processing the Reel. Check its status again later.",
      };
    }

    // IMPORTANT: From this point onward, a timeout or exception is
    // treated as ambiguous. Never automatically retry media_publish.
    const publishForm = new URLSearchParams({
      creation_id: containerId,
      access_token: accessToken,
    });

    let published: Record<string, unknown>;

    try {
      publishRequestStarted = true;

      published = await graphRequest(
        `${GRAPH_API}/${instagramUserId}/media_publish`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: publishForm,
          signal: AbortSignal.timeout(25_000),
        }
      );
    } catch (error) {
      const message =
        "Instagram's publish result could not be confirmed. Check the Instagram account before retrying.";

      console.error(
        "Instagram media_publish result is ambiguous:",
        error instanceof Error ? error.message : error
      );

      await markManualReview(item, message);

      return {
        success: false,
        ambiguous: true,
        retrySafe: false,
        error: message,
      };
    }

    if (typeof published.id !== "string") {
      const message =
        "Instagram returned no media ID. Check the Instagram account before retrying.";

      await markManualReview(item, message);

      return {
        success: false,
        ambiguous: true,
        retrySafe: false,
        error: message,
      };
    }

    const mediaId = published.id;

    // Permalink retrieval is best-effort. The media ID is the primary
    // evidence that Instagram accepted the publication.
    let permalink: string | undefined;

    try {
      const mediaDetails = await graphRequest(
        `${GRAPH_API}/${mediaId}?fields=id,permalink&access_token=${encodeURIComponent(
          accessToken
        )}`,
        {
          signal: AbortSignal.timeout(15_000),
        }
      );

      if (typeof mediaDetails.permalink === "string") {
        permalink = mediaDetails.permalink;
      }
    } catch (error) {
      console.warn(
        "Could not retrieve Instagram permalink:",
        error instanceof Error ? error.message : error
      );
    }

    const publishedAt = new Date().toISOString();

    // Save the media ID to content first. This helps prevent a second
    // publish if synchronizing the publication row subsequently fails.
    const { error: saveContentError } = await supabaseAdmin
      .from("content")
      .update({
        status: "published",
        published_at: publishedAt,
        instagram_media_id: mediaId,
        permalink: permalink ?? null,
        publishing_error: null,
        publishing_started_at: null,
      })
      .eq("id", item.id)
      .eq("user_id", item.user_id);

    if (saveContentError) {
      const message =
        "Instagram returned a media ID, but saving the content status failed. Manual review is required.";

      console.error(
        "Could not save published Instagram content:",
        saveContentError.message
      );

      await markManualReview(item, message);

      return {
        success: false,
        ambiguous: true,
        retrySafe: false,
        mediaId,
        permalink,
        error: message,
      };
    }

    const publicationSynced = await updateInstagramPublication(
      item.id,
      item.user_id,
      {
        status: "published",
        platform_media_id: mediaId,
        permalink: permalink ?? null,
        error_message: null,
        published_at: publishedAt,
        publishing_started_at: null,
        retry_safe: false,
        manual_review_required: false,
      }
    );

    if (!publicationSynced) {
      // Content already contains the Instagram media ID, so do not
      // mark this publication retryable.
      return {
        success: true,
        mediaId,
        permalink,
        retrySafe: false,
        error:
          "Instagram published the Reel, but the publication record could not be synchronized. Check the dashboard/database.",
      };
    }

    return {
      success: true,
      mediaId,
      permalink,
      retrySafe: false,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Unexpected Instagram publishing error.";

    console.error(
      "Instagram publishing failed:",
      errorMessage
    );

    // If media_publish started, or a container ID was lost after
    // creation, never turn this into an ordinary retryable failure.
    if (publishRequestStarted || containerSaveFailed) {
      const message = publishRequestStarted
        ? "Instagram's publish result could not be confirmed. Check the Instagram account before retrying."
        : "The Instagram container was created, but its ID could not be saved. Manual review is required before retrying.";

      await markManualReview(item, message);

      return {
        success: false,
        ambiguous: true,
        retrySafe: false,
        error: message,
      };
    }


    const { data: contentUpdate, error: contentError } =
      await supabaseAdmin
        .from("content")
        .update({
          status: "draft",
          publishing_error: errorMessage,
          publishing_started_at: null,
        })
        .eq("id", item.id)
        .eq("user_id", item.user_id)
        .eq("status", "scheduled")
        .select("id")
        .maybeSingle();

    if (contentError || !contentUpdate) {
      console.error(
        "Could not safely reset content after pre-publish failure:",
        contentError?.message || "Content was not in scheduled status."
      );

      await markManualReview(
        item,
        "Pre-publish failure occurred, but content state could not be safely synchronized. Manual review required."
      );

      return {
        success: false,
        retrySafe: false,
        ambiguous: false,
        error:
          "Content state could not be synchronized. Manual review is required.",
      };
    }

    const retryEligible = canSafelyRetryInstagramFailure({
      publishRequestStarted,
      containerSaveFailed,
      contentStateSynchronized: true,
    });

    const publicationUpdated = await updateInstagramPublication(
      item.id,
      item.user_id,
      {
        status: "failed",
        error_message: errorMessage,
        publishing_started_at: null,
        retry_safe: retryEligible,
        manual_review_required: !retryEligible,
      }
    );


    return {
      success: false,
      retrySafe: retryEligible && publicationUpdated,
      error: errorMessage,
    };

  }
}
