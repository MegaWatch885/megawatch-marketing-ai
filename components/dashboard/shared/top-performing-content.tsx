
"use client";

import Link from "next/link";
import {
  Eye,
  Heart,
  MessageCircle,
  Share2,
  TrendingUp,
  ExternalLink,
  Trophy,
} from "lucide-react";

interface InstagramReel {
  content_id: string;
  title: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  engagement_rate: number;
}

interface FacebookPost {
  id: string;
  title: string;
  message: string | null;
  created_time: string | null;
  permalink_url: string | null;
  likes: number;
  comments: number;
  shares: number;
  totalEngagement: number;
}

interface TopPerformingContentProps {
  platform: "Instagram" | "Facebook";
  instagramTopByViews?: InstagramReel[];
  instagramTopByEngagement?: InstagramReel[];
  facebookTopByEngagement?: FacebookPost[];
}

const numberFormat = (value: number) =>
  new Intl.NumberFormat("en-IN").format(value);

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 text-center">
      <Trophy size={24} className="mb-2 text-slate-400" />
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50">
        <Trophy size={21} className="text-blue-600" />
      </div>
      <div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function InstagramRanking({
  title,
  reels,
  type,
}: {
  title: string;
  reels: InstagramReel[];
  type: "views" | "engagement";
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-2">
        {type === "views" ? (
          <Eye size={18} className="text-blue-600" />
        ) : (
          <TrendingUp size={18} className="text-purple-600" />
        )}
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      </div>

      {reels.length === 0 ? (
        <EmptyState message="No Instagram performance data available yet." />
      ) : (
        <div className="space-y-2">
          {reels.map((reel, index) => (
            <Link
              key={reel.content_id}
              href={`/content-library/${reel.content_id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-transparent p-3 transition hover:border-slate-200 hover:bg-slate-50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                  {index + 1}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {reel.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {type === "views"
                      ? `Reach: ${numberFormat(reel.reach)}`
                      : `${numberFormat(reel.likes)} likes · ${numberFormat(reel.comments)} comments`}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-slate-900">
                  {type === "views"
                    ? numberFormat(reel.views)
                    : `${reel.engagement_rate.toFixed(2)}%`}
                </p>
                <p className="text-xs text-slate-500">
                  {type === "views" ? "views" : "engagement"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function InstagramContent({
  topByViews,
  topByEngagement,
}: {
  topByViews: InstagramReel[];
  topByEngagement: InstagramReel[];
}) {
  return (
    <>
      <SectionHeading
        title="Top-Performing Reels"
        description="Your best Instagram content by views and engagement."
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <InstagramRanking
          title="Top 5 by Views"
          reels={topByViews}
          type="views"
        />

        <InstagramRanking
          title="Top 5 by Engagement"
          reels={topByEngagement}
          type="engagement"
        />
      </div>
    </>
  );
}

function FacebookContent({
  posts,
}: {
  posts: FacebookPost[];
}) {
  return (
    <>
      <SectionHeading
        title="Top-Performing Facebook Posts"
        description="Your best Facebook posts ranked by total engagement."
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {posts.length === 0 ? (
          <EmptyState message="No Facebook post performance data available yet." />
        ) : (
          <div className="space-y-3">
            {posts.map((post, index) => (
              <article
                key={post.id}
                className="rounded-xl border border-slate-100 p-4 transition hover:border-blue-100 hover:bg-slate-50/70"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                      {index + 1}
                    </span>

                    <div className="min-w-0">
                      <h3 className="font-semibold text-slate-900">
                        {post.title}
                      </h3>

                      <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-500">
                        {post.message || "No post description available."}
                      </p>

                      <p className="mt-2 text-xs text-slate-400">
                        {post.created_time
                          ? new Date(post.created_time).toLocaleDateString("en-IN")
                          : "Date unavailable"}
                      </p>

                      {post.permalink_url && (
                        <a
                          href={post.permalink_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                        >
                          View Facebook Post
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-3 text-sm sm:grid-cols-4 lg:min-w-[360px] lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                    <div>
                      <Heart size={15} className="mb-1 text-rose-500" />
                      <p className="text-xs text-slate-500">Likes</p>
                      <p className="font-semibold text-slate-900">
                        {numberFormat(post.likes)}
                      </p>
                    </div>

                    <div>
                      <MessageCircle size={15} className="mb-1 text-blue-500" />
                      <p className="text-xs text-slate-500">Comments</p>
                      <p className="font-semibold text-slate-900">
                        {numberFormat(post.comments)}
                      </p>
                    </div>

                    <div>
                      <Share2 size={15} className="mb-1 text-purple-500" />
                      <p className="text-xs text-slate-500">Shares</p>
                      <p className="font-semibold text-slate-900">
                        {numberFormat(post.shares)}
                      </p>
                    </div>

                    <div>
                      <TrendingUp size={15} className="mb-1 text-green-600" />
                      <p className="text-xs text-slate-500">Total Engagement</p>
                      <p className="font-bold text-blue-700">
                        {numberFormat(post.totalEngagement)}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function TopPerformingContent({
  platform,
  instagramTopByViews = [],
  instagramTopByEngagement = [],
  facebookTopByEngagement = [],
}: TopPerformingContentProps) {
  return (
    <section className="mt-8 mb-8">
      {platform === "Instagram" ? (
        <InstagramContent
          topByViews={instagramTopByViews}
          topByEngagement={instagramTopByEngagement}
        />
      ) : (
        <FacebookContent posts={facebookTopByEngagement} />
      )}
    </section>
  );
}
