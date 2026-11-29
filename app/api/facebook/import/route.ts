
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const GRAPH_VERSION = "v26.0";
const EXPECTED_PAGE_ID = "1347260108473147";

type FacebookPost = {
  id: string;
  message?: string;
  permalink_url?: string;
  created_time?: string;
  full_picture?: string;
};

type FacebookPostsResponse = {
  data?: FacebookPost[];
  paging?: {
    next?: string;
  };
  error?: {
    message?: string;
  };
};

export async function POST() {
  try {
    const authClient = await createClient();

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: connection, error: connectionError } =
      await supabaseAdmin
        .from("facebook_connections")
        .select("page_id, page_name, access_token")
        .eq("user_id", user.id)
        .eq("page_id", EXPECTED_PAGE_ID)
        .maybeSingle();

    if (connectionError) {
      console.error(
        "Facebook connection lookup failed:",
        connectionError.message
      );

      return NextResponse.json(
        {
          success: false,
          error: "Could not load your Facebook connection.",
        },
        { status: 500 }
      );
    }

    if (!connection?.access_token || !connection.page_id) {
      return NextResponse.json(
        {
          success: false,
          error: "Connect your Facebook Page before importing posts.",
        },
        { status: 400 }
      );
    }

    const postsUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${connection.page_id}/posts`
    );

    postsUrl.searchParams.set(
      "fields",
      "id,message,permalink_url,created_time,full_picture"
    );

    postsUrl.searchParams.set("limit", "25");

    const response = await fetch(postsUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${connection.access_token}`,
      },
      cache: "no-store",
    });

    const result =
      (await response.json().catch(() => ({}))) as FacebookPostsResponse;

    if (!response.ok || result.error) {
      console.error(
        "Facebook posts fetch failed:",
        result.error?.message
      );

      return NextResponse.json(
        {
          success: false,
          error: result.error?.message ?? "Facebook posts fetch failed.",
        },
        { status: 502 }
      );
    }

    const posts = Array.isArray(result.data) ? result.data : [];

    const imported: Array<Record<string, unknown>> = [];
    const skipped: Array<Record<string, unknown>> = [];
    const errors: Array<Record<string, unknown>> = [];

    for (const post of posts) {
      if (!post.id) {
        errors.push({
          postId: "unknown",
          error: "Facebook returned an invalid post ID.",
        });
        continue;
      }

      const title =
        post.message?.split("\n")[0]?.trim() ||
        `Facebook Post ${post.id}`;

      try {
        const { data: existing, error: lookupError } =
          await supabaseAdmin
            .from("content")
            .select("id, title")
            .eq("user_id", user.id)
            .eq("facebook_post_id", post.id)
            .maybeSingle();

        if (lookupError) {
          throw new Error(
            `Could not check existing content: ${lookupError.message}`
          );
        }

        if (existing) {
          const { error: updateError } = await supabaseAdmin
            .from("content")
            .update({
              permalink: post.permalink_url ?? null,
              thumbnail_url: post.full_picture ?? null,
            })
            .eq("id", existing.id)
            .eq("user_id", user.id);

          if (updateError) {
            throw new Error(updateError.message);
          }

          skipped.push({
            postId: post.id,
            contentId: existing.id,
            title: existing.title,
            reason: "Already imported; details refreshed.",
          });

          continue;
        }

        const { data: created, error: insertError } =
          await supabaseAdmin
            .from("content")
            .insert({
              user_id: user.id,
              title,
              description: post.message ?? null,
              facebook_post_id: post.id,
              permalink: post.permalink_url ?? null,
              thumbnail_url: post.full_picture ?? null,
              category: "Facebook",
              status: "published",
              published_at: post.created_time ?? null,
            })
            .select(
              "id, title, facebook_post_id, permalink, thumbnail_url"
            )
            .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        imported.push(created);
      } catch (error) {
        console.error(
          `Facebook import failed for post ${post.id}:`,
          error
        );

        errors.push({
          postId: post.id,
          title,
          error:
            error instanceof Error
              ? error.message
              : "Could not import this Facebook post.",
        });
      }
    }

    return NextResponse.json({
      success: true,
      pageName: connection.page_name ?? null,
      fetched: posts.length,
      importedCount: imported.length,
      alreadyImportedCount: skipped.length,
      errorCount: errors.length,
      imported,
      skipped,
      errors,
      nextPageAvailable: Boolean(result.paging?.next),
    });
  } catch (error) {
    console.error(
      "Facebook import failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        error: "Facebook import failed.",
      },
      { status: 500 }
    );
  }
}
