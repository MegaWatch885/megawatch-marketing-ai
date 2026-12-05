import { supabase } from "@/lib/supabase/client";
import { getAIProvider } from "./ai";
import type { ReelIdea } from "./ai/provider";

import {
  getTopFacebookPosts,
  type FacebookPost,
} from "./facebook-performance.service";


// --------------------- For Instagram Content Recommendation ------------------------------------ //

export async function generateAI(
  contentId: string,
  title: string
) {
  console.log("🔥 generateAI CALLED");
  console.log("🔥 CONTENT TITLE:", title);

  const provider = getAIProvider();

  console.log("🔥 PROVIDER CREATED:", provider.constructor.name);

  const result = await provider.analyzeContent({
    title,
  });

  console.log("AI analysis completed.");

  const { data, error } = await supabase
    .from("content_ai")
    .insert({
      content_id: contentId,
      ...result,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getAIAnalysis(
  contentId: string
) {
  const { data, error } =
    await supabase
      .from("content_ai")
      .select("*")
      .eq("content_id", contentId)
      .maybeSingle();

  if (error) throw error;

  return data;
}

export async function getAllAIAnalysis() {
  const { data, error } = await supabase
    .from("content_ai")
    .select(`
      *,
      content (
        id,
        title,
        status,
        scheduled_for,
        published_at
      )
    `)
    .order("created_at", {
      ascending: false,
    });

  if (error) throw error;

  return data || [];
}


export async function generateSuggestedReels() {
  const { getTopPerformingReels } = await import(
    "./performance.service"
  );

  const { topByViews, topByEngagement } =
    await getTopPerformingReels();

  const aiAnalyses = await getAllAIAnalysis();

  const analysisRows = (aiAnalyses ?? []) as Array<{
    content_id?: string;
    category?: string | null;
    topic?: string | null;
  }>;

  const analysisByContent = new Map(
    analysisRows.map((item) => [
      item.content_id,
      item,
    ])
  );

  const topReels = [
    ...topByViews,
    ...topByEngagement,
  ];

  const topPerformingTitles = [
    ...new Set(
      topReels
        .map((reel) => reel.title?.trim())
        .filter((title): title is string => Boolean(title))
    ),
  ].slice(0, 5);


  const topPerformingTopics: string[] = [];
  const topPerformingCategories: string[] = [];

  for (const reel of topReels) {
    const analysis = analysisByContent.get(
      reel.content_id
    );

    if (
      analysis?.topic &&
      !topPerformingTopics.includes(analysis.topic)
    ) {
      topPerformingTopics.push(analysis.topic);
    }

    if (
      analysis?.category &&
      !topPerformingCategories.includes(
        analysis.category
      )
    ) {
      topPerformingCategories.push(
        analysis.category
      );
    }
  }


  console.log("Reel idea input:", {
    topPerformingTopics,
    topPerformingCategories,
  });



  const provider = getAIProvider();


  return provider.generateReelIdeas({
    topPerformingTopics:
      topPerformingTopics.length > 0
        ? topPerformingTopics.slice(0, 5)
        : ["Entertainment"],

    topPerformingCategories:
      topPerformingCategories.length > 0
        ? topPerformingCategories.slice(0, 5)
        : ["General"],

    topPerformingTitles:
      topPerformingTitles.length > 0
        ? topPerformingTitles
        : ["No title available"],
  });



}


// --------------------- For Facebook Content Recommendation ------------------------------------ //

export async function generateFacebookContentRecommendations(
  posts: FacebookPost[]
) {
  const { topByEngagement } = getTopFacebookPosts(posts);

  if (topByEngagement.length === 0) {
    return [
      {
        title: "Collect more Facebook performance data",
        reason:
          "Publish and sync Facebook posts to generate performance-based recommendations.",
        type: "caution" as const,
      },
    ];
  }

  const recommendations: {
    title: string;
    reason: string;
    type: "success" | "suggestion" | "caution";
  }[] = [];

  const bestPost = topByEngagement[0];

  recommendations.push({
    title: "Repeat successful Facebook content patterns",
    reason: `Your post "${bestPost.title}" generated ${bestPost.totalEngagement.toLocaleString()} total interactions (${bestPost.likes} reactions, ${bestPost.comments} comments and ${bestPost.shares} shares). Consider testing a similar content format.`,
    type: "success",
  });

  const mostSharedPost = [...topByEngagement].sort(
    (a, b) => b.shares - a.shares
  )[0];

  if (mostSharedPost.shares > 0) {
    recommendations.push({
      title: "Create more shareable content",
      reason: `"${mostSharedPost.title}" received ${mostSharedPost.shares} shares. Review its topic and format when planning future Facebook posts.`,
      type: "suggestion",
    });
  }

  const mostCommentedPost = [...topByEngagement].sort(
    (a, b) => b.comments - a.comments
  )[0];

  if (mostCommentedPost.comments > 0) {
    recommendations.push({
      title: "Encourage meaningful conversations",
      reason: `"${mostCommentedPost.title}" received ${mostCommentedPost.comments} comments. Test similar discussion-oriented content.`,
      type: "suggestion",
    });
  }

  return recommendations;
}

export async function generateSuggestedFacebookPosts(
  posts: FacebookPost[]
) {
  const { topByEngagement } = getTopFacebookPosts(posts);

  if (topByEngagement.length === 0) {
    return [];
  }

  const provider = getAIProvider();

  return provider.generateFacebookPostIdeas({
    topPerformingPosts: topByEngagement
      .slice(0, 3)
      .map((post) => ({
        title: post.title,
        message: post.message,
        likes: post.likes,
        comments: post.comments,
        shares: post.shares,
        totalEngagement: post.totalEngagement,
      })),
  });
}


export type AIProviderName =
  | "openrouter"
  | "mock";

export type AIProviderSelection = {
  provider: AIProviderName;
  model?: string;
};

export type AIModelOption = {
  id: string;
  name: string;
  provider: AIProviderName;
};