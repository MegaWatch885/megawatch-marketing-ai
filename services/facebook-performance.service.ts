export type FacebookPost = {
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

export type FacebookPostPerformance = {
  id: string;
  title: string;
  message: string;
  permalink_url: string;
  created_time: string;
  likes: number;
  comments: number;
  shares: number;
  totalEngagement: number;
};

export function getTopFacebookPosts(
  posts: FacebookPost[]
) {
  const normalizedPosts: FacebookPostPerformance[] =
    posts.map((post) => {
      const likes =
        post.reactions?.summary?.total_count ?? 0;

      const comments =
        post.comments?.summary?.total_count ?? 0;

      const shares =
        post.shares?.count ?? 0;

      return {
        id: post.id,
        title:
          post.message?.trim().split("\n")[0] ||
          "Facebook Post",
        message: post.message ?? "",
        permalink_url: post.permalink_url ?? "",
        created_time: post.created_time ?? "",
        likes,
        comments,
        shares,
        totalEngagement: likes + comments + shares,
      };
    });

  return {
    topByEngagement: [...normalizedPosts]
      .sort(
        (a, b) =>
          b.totalEngagement - a.totalEngagement
      )
      .slice(0, 5),

    recentPosts: [...normalizedPosts]
      .sort(
        (a, b) =>
          new Date(b.created_time).getTime() -
          new Date(a.created_time).getTime()
      )
      .slice(0, 5),

    totals: {
      posts: normalizedPosts.length,
      likes: normalizedPosts.reduce(
        (sum, post) => sum + post.likes,
        0
      ),
      comments: normalizedPosts.reduce(
        (sum, post) => sum + post.comments,
        0
      ),
      shares: normalizedPosts.reduce(
        (sum, post) => sum + post.shares,
        0
      ),
    },
  };
}