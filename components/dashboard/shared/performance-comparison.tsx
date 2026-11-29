
"use client";

import Link from "next/link";
import {
  BarChart3,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  TrendingUp,
} from "lucide-react";

interface InstagramReel {
  content_id: string;
  title: string;
  views: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagement_rate: number;
}

interface FacebookPost {
  id: string;
  title: string;
  created_time: string | null;
  likes: number;
  comments: number;
  shares: number;
  totalEngagement: number;
}

interface PerformanceComparisonProps {
  platform: "Instagram" | "Facebook";
  instagramReels?: InstagramReel[];
  facebookPosts?: FacebookPost[];
}

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-IN").format(value);

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <BarChart3 size={28} className="mb-3 text-slate-400" />
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}

function TableHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50">
        <BarChart3 size={21} className="text-blue-600" />
      </div>

      <div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function TableContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      {children}
    </div>
  );
}

function InstagramComparison({
  reels,
}: {
  reels: InstagramReel[];
}) {
  return (
    <section className="mt-8 mb-8">
      <TableHeading
        title="Reel Performance Comparison"
        description="Compare views, reach and engagement across your top reels."
      />

      <TableContainer>
        {reels.length === 0 ? (
          <EmptyState message="No Instagram performance data available yet." />
        ) : (
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-4 font-semibold text-slate-600">Reel</th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye size={14} /> Views
                  </span>
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">Reach</th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Heart size={14} /> Likes
                  </span>
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle size={14} /> Comments
                  </span>
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">Shares</th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Bookmark size={14} /> Saves
                  </span>
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  Engagement
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {reels.map((reel) => (
                <tr
                  key={reel.content_id}
                  className="transition-colors hover:bg-slate-50"
                >
                  <td className="max-w-[220px] px-5 py-4">
                    <Link
                      href={`/content-library/${reel.content_id}`}
                      className="font-semibold text-slate-800 transition hover:text-blue-600 hover:underline"
                    >
                      <span className="block truncate">{reel.title}</span>
                    </Link>
                  </td>

                  <td className="px-4 py-4 font-semibold text-slate-900">
                    {formatNumber(reel.views)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(reel.reach)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(reel.likes)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(reel.comments)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(reel.shares)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(reel.saves)}
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1.5 font-semibold text-green-700">
                      <TrendingUp size={13} />
                      {reel.engagement_rate.toFixed(2)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableContainer>
    </section>
  );
}

function FacebookComparison({
  posts,
}: {
  posts: FacebookPost[];
}) {
  return (
    <section className="mt-8 mb-8">
      <TableHeading
        title="Facebook Post Performance Comparison"
        description="Compare likes, comments, shares and total engagement."
      />

      <TableContainer>
        {posts.length === 0 ? (
          <EmptyState message="No Facebook post comparison data available yet." />
        ) : (
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-5 py-4 font-semibold text-slate-600">
                  Facebook Post
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  Likes
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  Comments
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  Shares
                </th>
                <th className="px-4 py-4 font-semibold text-slate-600">
                  Total Engagement
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {posts.map((post) => (
                <tr
                  key={post.id}
                  className="transition-colors hover:bg-slate-50"
                >
                  <td className="max-w-[250px] px-5 py-4">
                    <p className="truncate font-semibold text-slate-800">
                      {post.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {post.created_time
                        ? new Date(post.created_time).toLocaleDateString("en-IN")
                        : "Date unavailable"}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(post.likes)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(post.comments)}
                  </td>
                  <td className="px-4 py-4 text-slate-600">
                    {formatNumber(post.shares)}
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex rounded-lg bg-blue-50 px-2.5 py-1.5 font-bold text-blue-700">
                      {formatNumber(post.totalEngagement)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableContainer>
    </section>
  );
}

export default function PerformanceComparison({
  platform,
  instagramReels = [],
  facebookPosts = [],
}: PerformanceComparisonProps) {
  if (platform === "Instagram") {
    return <InstagramComparison reels={instagramReels} />;
  }

  if (platform === "Facebook") {
    return <FacebookComparison posts={facebookPosts} />;
  }

  return null;
}
