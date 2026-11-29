
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

const GRAPH_VERSION = "v26.0";
const EXPECTED_PAGE_ID = "1347260108473147";
const CACHE_TTL_MS = 5 * 60 * 1000;

const INSIGHT_METRICS = [
  "page_media_view",
  "page_follows",
  "page_post_engagements",
] as const;

type InsightMetric = (typeof INSIGHT_METRICS)[number];

type GraphInsightResponse = {
  data?: Array<{
    name?: string;
    title?: string;
    period?: string;
    values?: Array<{
      value?: number | Record<string, number>;
      end_time?: string;
    }>;
  }>;
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
  };
};

type FacebookPost = {
  id: string;
  message?: string;
  permalink_url?: string;
  created_time?: string;
  shares?: {
    count?: number;
  };
  reactions?: {
    summary?: {
      total_count?: number;
    };
  };
  comments?: {
    summary?: {
      total_count?: number;
    };
  };
};

type GraphPostsResponse = {
  data?: FacebookPost[];
  paging?: {
    next?: string;
  };
  error?: {
    message?: string;
    code?: number;
  };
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
        {
          success: false,
          error: "Please log in first.",
        },
        { status: 401 }
      );
    }

    const { data: connection, error: connectionError } =
      await supabaseAdmin
        .from("facebook_connections")
        .select("page_id, access_token")
        .eq("user_id", user.id)
        .eq("page_id", EXPECTED_PAGE_ID)
        .maybeSingle();

    if (connectionError) {
      console.error(
        "Facebook insights connection lookup failed:",
        connectionError.message
      );

      return NextResponse.json(
        {
          success: false,
          error: "Could not read Facebook connection.",
        },
        { status: 500 }
      );
    }

    if (!connection?.access_token) {
      return NextResponse.json(
        {
          success: false,
          error: "Facebook Page is not connected. Connect it first.",
        },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);

    const requestedDays = searchParams.get("days");
    const allTime = searchParams.get("all") === "true";

    const days: 7 | 30 | 0 = allTime
      ? 0
      : requestedDays === "30"
        ? 30
        : 7;

    const rangeDays = allTime ? 730 : days;

    // Explicit refresh bypasses the saved cache.
    const forceRefresh = searchParams.get("refresh") === "1";

    // Read saved Facebook Insights from Supabase.
    const { data: cachedRow, error: cacheReadError } =
      await supabaseAdmin
        .from("facebook_insights_cache")
        .select("data, synced_at")
        .eq("user_id", user.id)
        .eq("page_id", connection.page_id)
        .eq("days", days)
        .maybeSingle();

    if (cacheReadError) {
      console.error(
        "Facebook insights cache read failed:",
        cacheReadError.message
      );
    }

    const syncedAtMs = cachedRow?.synced_at
      ? new Date(cachedRow.synced_at).getTime()
      : NaN;

    const cacheAgeMs = Number.isFinite(syncedAtMs)
      ? Date.now() - syncedAtMs
      : Infinity;

    const cacheIsFresh =
      cacheAgeMs >= 0 && cacheAgeMs < CACHE_TTL_MS;

    // Return cache only when it is fresh and refresh was not requested.
    if (!forceRefresh && cachedRow?.data && cacheIsFresh) {
      return NextResponse.json({
        ...cachedRow.data,
        cached: true,
        syncedAt: cachedRow.synced_at,
      });
    }

    // Prepare requested date range.
    const until = new Date();
    const since = new Date();

    since.setUTCDate(since.getUTCDate() - (rangeDays - 1));

    const formatDate = (date: Date) =>
      date.toISOString().slice(0, 10);

    const results: Partial<
      Record<InsightMetric, GraphInsightResponse["data"]>
    > = {};

    const metricErrors: Partial<
      Record<InsightMetric, string>
    > = {};

    // Fetch each Facebook Insights metric.
    for (const metric of INSIGHT_METRICS) {
      const url = new URL(
        `https://graph.facebook.com/${GRAPH_VERSION}/${connection.page_id}/insights`
      );

      url.searchParams.set("metric", metric);
      url.searchParams.set("period", "day");
      url.searchParams.set("since", formatDate(since));
      url.searchParams.set("until", formatDate(until));

      const response = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${connection.access_token}`,
        },
        cache: "no-store",
      });

      const result =
        (await response.json().catch(() => ({}))) as GraphInsightResponse;

      if (!response.ok || result.error) {
        metricErrors[metric] =
          result.error?.message ??
          `Meta API request failed (${response.status}).`;

        continue;
      }

      results[metric] = result.data ?? [];
    }

    // Fetch Facebook Page posts with pagination.
    const postsUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${connection.page_id}/posts`
    );

    postsUrl.searchParams.set(
      "fields",
      "id,message,permalink_url,created_time,shares,reactions.limit(0).summary(true),comments.limit(0).summary(true)"
    );

    postsUrl.searchParams.set(
      "since",
      String(Math.floor(since.getTime() / 1000))
    );

    postsUrl.searchParams.set(
      "until",
      String(Math.floor(until.getTime() / 1000))
    );

    postsUrl.searchParams.set("limit", "100");

    let recentPosts: FacebookPost[] = [];

    const postMetrics = {
      likes: 0,
      comments: 0,
      shares: 0,
      sharesAvailable: true,
      postsCount: 0,
      saves: null as number | null,
      savesAvailable: false,
    };

    let postsError: string | null = null;

    let nextPostsUrl: string | null = postsUrl.toString();
    let pageCount = 0;

    // Safety limit: maximum 50 pages (up to 5,000 posts).
    const MAX_POST_PAGES = 50;

    while (nextPostsUrl && pageCount < MAX_POST_PAGES) {
      let currentUrl: URL;

      try {
        currentUrl = new URL(nextPostsUrl);
      } catch {
        postsError = "Invalid Facebook pagination URL.";
        break;
      }

      // Only follow official Facebook Graph API pagination URLs.
      if (
        currentUrl.protocol !== "https:" ||
        currentUrl.hostname !== "graph.facebook.com" ||
        currentUrl.port !== ""
      ) {
        postsError = "Unexpected Facebook pagination URL.";
        break;
      }

      const postsResponse = await fetch(currentUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${connection.access_token}`,
        },
        cache: "no-store",
      });

      const postsResult =
        (await postsResponse.json().catch(() => ({}))) as GraphPostsResponse;

      if (!postsResponse.ok || postsResult.error) {
        postsError =
          postsResult.error?.message ??
          `Meta posts request failed (${postsResponse.status}).`;
        break;
      }

      const pagePosts = postsResult.data ?? [];

      recentPosts.push(...pagePosts);

      nextPostsUrl = postsResult.paging?.next ?? null;

      pageCount++;
    }

    // Calculate engagement totals from all fetched posts.
    postMetrics.postsCount = recentPosts.length;

    for (const post of recentPosts) {
      postMetrics.likes +=
        post.reactions?.summary?.total_count ?? 0;

      postMetrics.comments +=
        post.comments?.summary?.total_count ?? 0;

      if (typeof post.shares?.count === "number") {
        postMetrics.shares += post.shares.count;
      } else {
        postMetrics.sharesAvailable = false;
      }
    }

    // Report if pagination reached the safety limit.
    if (nextPostsUrl && !postsError) {
      postsError =
        `Facebook post pagination reached the ${MAX_POST_PAGES}-page safety limit. ` +
        "Some older posts may not be included.";
    }


    const successfulMetrics = Object.keys(results).length;

    const responseData = {
      success: successfulMetrics > 0,
      pageId: connection.page_id,
      period: {
        since: formatDate(since),
        until: formatDate(until),
      },
      metrics: results,
      postMetrics,
      recentPosts,
      postsError,
      metricErrors,
      message:
        successfulMetrics === INSIGHT_METRICS.length
          ? "Facebook Insights fetched successfully."
          : successfulMetrics > 0
            ? "Some metrics were fetched. Check metricErrors for unsupported metrics or permissions."
            : "No metrics could be fetched. Check metricErrors and your Meta permissions.",
    };

    // Save successful or partially successful results in Supabase.
    if (responseData.success) {
      const syncedAt = new Date().toISOString();

      const { error: cacheWriteError } = await supabaseAdmin
        .from("facebook_insights_cache")
        .upsert(
          {
            user_id: user.id,
            page_id: connection.page_id,
            days,
            data: responseData,
            synced_at: syncedAt,
          },
          {
            onConflict: "user_id,page_id,days",
          }
        );

      if (cacheWriteError) {
        console.error(
          "Facebook insights cache save failed:",
          cacheWriteError.message
        );
      }

      return NextResponse.json({
        ...responseData,
        cached: false,
        syncedAt,
      });
    }

    return NextResponse.json({
      ...responseData,
      cached: false,
      syncedAt: null,
    });
  } catch (error) {
    console.error(
      "Facebook insights route error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      {
        success: false,
        error: "Unexpected error while fetching Facebook Insights.",
      },
      { status: 500 }
    );
  }
}
