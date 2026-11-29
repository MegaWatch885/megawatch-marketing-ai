"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Button from "@/components/ui/button";

type ContentStatus =
  | "uploaded"
  | "ready"
  | "scheduled"
  | "published"
  | string;

export interface DashboardOverviewData {
  total: number;
  uploaded: number;
  processing: number;
  ready: number;
  scheduled: number;
  published: number;

  aiReady: number;
  aiPending: number;
  topCategory: string | null;
  topTone: string | null;
  averageConfidence: number;

  nextScheduled: {
    id: string;
    title: string;
    scheduled_for: string | null;
  } | null;

  retryablePublications: {
    id: string;
    title: string;
    attempt_count: number;
    error_message: string | null;
    previewOnly?: boolean;
    content_id: string;
  }[];

  actionNeeded: {
    id: string;
    title: string;
    status: ContentStatus;
  }[];

  publishingActivity: {
    id: string;
    title: string;
    published_at: string | null;
  }[];

  upcoming: {
    id: string;
    title: string;
    scheduled_for: string | null;
  }[];

  recent: {
    id: string;
    title: string;
    created_at: string | null;
    status: ContentStatus;
  }[];
}

interface DashboardOverviewProps {
  data: DashboardOverviewData;

  // Kept for compatibility with the existing parent component.
  isUploadOpen: boolean;
  setIsUploadOpen: (open: boolean) => void;
  handleUpload: (...args: any[]) => any;

  retryingContentId: string | null;
  retryMessage: string | null;
  onRetryPublication: (contentId: string) => void;

  getStatusClass: (status: ContentStatus) => string;
  getStatusLabel: (status: ContentStatus) => string;

  uploadModal: ReactNode;
}

const formatDate = (
  value: string | null,
  dateStyle: "full" | "medium" = "medium"
) => {
  if (!value) return "";

  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle,
    timeStyle: "short",
  });
};

const cardClass =
  "rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40";

const sectionPadding = "p-5 sm:p-6";

function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
          {title}
        </h2>

        <p className="mt-1 text-sm leading-5 text-slate-500">
          {description}
        </p>
      </div>

      {action && (
        <div className="shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-9 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-sm ring-1 ring-slate-200/70">
        {icon}
      </div>

      <h3 className="mt-3 text-sm font-semibold text-slate-800">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-sm leading-5 text-slate-500">
        {description}
      </p>

      {action && (
        <div className="mt-4">
          {action}
        </div>
      )}
    </div>
  );
}

export default function DashboardOverview({
  data,
  setIsUploadOpen,
  retryingContentId,
  retryMessage,
  onRetryPublication,
  getStatusClass,
  getStatusLabel,
  uploadModal,
}: DashboardOverviewProps) {
  const aiCoverage =
    data.total > 0
      ? Math.min(
          Math.round((data.aiReady / data.total) * 100),
          100
        )
      : 0;

  const pipelineItems = [
    {
      label: "Uploaded",
      count: data.uploaded,
      icon: "📥",
      color: "bg-slate-500",
      iconBg: "bg-slate-100",
      textColor: "text-slate-700",
    },
    {
      label: "Ready",
      count: data.ready,
      icon: "✨",
      color: "bg-blue-500",
      iconBg: "bg-blue-50",
      textColor: "text-blue-700",
    },
    {
      label: "Scheduled",
      count: data.scheduled,
      icon: "📅",
      color: "bg-violet-500",
      iconBg: "bg-violet-50",
      textColor: "text-violet-700",
    },
    {
      label: "Published",
      count: data.published,
      icon: "🚀",
      color: "bg-emerald-500",
      iconBg: "bg-emerald-50",
      textColor: "text-emerald-700",
    },
  ];

  const stats = [
    {
      label: "Total Content",
      value: data.total,
      icon: "📚",
      iconBg: "bg-slate-100",
      accent: "text-slate-700",
    },
    {
      label: "Uploaded",
      value: data.uploaded,
      icon: "📥",
      iconBg: "bg-blue-50",
      accent: "text-blue-600",
    },
    {
      label: "Processing",
      value: data.processing,
      icon: "⚙️",
      iconBg: "bg-amber-50",
      accent: "text-amber-600",
    },
    {
      label: "Ready",
      value: data.ready,
      icon: "✨",
      iconBg: "bg-indigo-50",
      accent: "text-indigo-600",
    },
    {
      label: "Scheduled",
      value: data.scheduled,
      icon: "📅",
      iconBg: "bg-violet-50",
      accent: "text-violet-600",
    },
    {
      label: "Published",
      value: data.published,
      icon: "🚀",
      iconBg: "bg-emerald-50",
      accent: "text-emerald-600",
    },
  ];

  return (
    <>
      <div className="space-y-6">

        {/* -------------------------------------------------- */}
        {/* STATS */}
        {/* -------------------------------------------------- */}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
          {stats.map((item) => (
            <div
              key={item.label}
              className={`${cardClass} group relative overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 sm:text-sm">
                  {item.label}
                </p>

                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${item.iconBg}`}
                >
                  {item.icon}
                </div>
              </div>

              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {item.value.toLocaleString("en-IN")}
              </p>

              <div className="absolute bottom-0 left-0 h-0.5 w-full bg-slate-100">
                <div
                  className={`h-full transition-all ${item.accent.replace(
                    "text-",
                    "bg-"
                  )}`}
                  style={{
                    width:
                      data.total > 0
                        ? `${Math.min(
                            (item.value / data.total) * 100,
                            100
                          )}%`
                        : "0%",
                  }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* -------------------------------------------------- */}
        {/* CONTENT PIPELINE */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Content Pipeline"
            description="Track your content journey from upload to publishing."
            action={
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                {data.total} Total Items
              </span>
            }
          />

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {pipelineItems.map((item) => {
              const percentage =
                data.total > 0
                  ? Math.min(
                      (item.count / data.total) * 100,
                      100
                    )
                  : 0;

              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-600">
                      {item.label}
                    </span>

                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.iconBg}`}
                    >
                      {item.icon}
                    </span>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <p className="text-2xl font-bold tracking-tight text-slate-900">
                      {item.count}
                    </p>

                    <span
                      className={`text-xs font-semibold ${item.textColor}`}
                    >
                      {Math.round(percentage)}%
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                      style={{
                        width: `${percentage}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* AI COVERAGE */}

          <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 to-blue-50/60 p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-sm ring-1 ring-indigo-100">
                  🧠
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-900">
                    AI Coverage
                  </p>

                  <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                    {data.aiReady} of {data.total} content items have AI analysis.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 sm:min-w-[180px] sm:justify-end">
                <span className="text-2xl font-bold tracking-tight text-indigo-700">
                  {aiCoverage}%
                </span>

                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100">
                  {data.aiPending} Pending
                </span>
              </div>
            </div>

            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/80 ring-1 ring-indigo-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                style={{
                  width: `${aiCoverage}%`,
                }}
              />
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* NEXT SCHEDULED CONTENT */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Next Scheduled Content"
            description="Your next upcoming publishing slot."
            action={
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-lg">
                📅
              </div>
            }
          />

          {data.nextScheduled ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/80 via-white to-blue-50/60">
              <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-semibold text-violet-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                    Scheduled
                  </span>

                  <h3 className="mt-4 break-words text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                    {data.nextScheduled.title}
                  </h3>

                  <p className="mt-3 text-xs font-medium uppercase tracking-wider text-slate-500">
                    Scheduled For
                  </p>

                  <p className="mt-1 text-base font-semibold text-slate-800 sm:text-lg">
                    {data.nextScheduled.scheduled_for
                      ? formatDate(
                          data.nextScheduled.scheduled_for,
                          "full"
                        )
                      : "No schedule time"}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    India Standard Time
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row lg:min-w-[160px] lg:flex-col">
                  <Link
                    href={`/content-library/${data.nextScheduled.id}`}
                    className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700"
                  >
                    Manage Content
                    <span className="ml-2">→</span>
                  </Link>

                  <Link
                    href="/calendar"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50"
                  >
                    View Calendar
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState
                icon="📅"
                title="No upcoming content"
                description="Schedule your next content to see it here."
                action={
                  <Link
                    href="/content-library"
                    className="inline-flex items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
                  >
                    Go to Content Library
                    <span className="ml-2">→</span>
                  </Link>
                }
              />
            </div>
          )}
        </section>

        {/* -------------------------------------------------- */}
        {/* QUICK ACTIONS */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Quick Actions"
            description="Jump directly to the tools you use most."
          />

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="group flex min-h-[92px] items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-indigo-50 hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl shadow-sm ring-1 ring-indigo-100 transition group-hover:scale-105">
                ⬆️
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-bold text-indigo-900">
                  Upload Content
                </span>

                <span className="mt-1 block text-xs text-indigo-700/80">
                  Add new content
                </span>
              </span>

              <span className="ml-auto text-indigo-400 transition group-hover:translate-x-1">
                →
              </span>
            </button>

            <Link
              href="/ai-studio"
              className="group flex min-h-[92px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xl transition group-hover:scale-105">
                🤖
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">
                  AI Studio
                </span>

                <span className="mt-1 block text-xs text-slate-500">
                  Explore AI tools
                </span>
              </span>

              <span className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-indigo-500">
                →
              </span>
            </Link>

            <Link
              href="/calendar"
              className="group flex min-h-[92px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-xl transition group-hover:scale-105">
                📅
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">
                  Calendar
                </span>

                <span className="mt-1 block text-xs text-slate-500">
                  Manage schedule
                </span>
              </span>

              <span className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-violet-500">
                →
              </span>
            </Link>

            <Link
              href="/analytics"
              className="group flex min-h-[92px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xl transition group-hover:scale-105">
                📊
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">
                  Analytics
                </span>

                <span className="mt-1 block text-xs text-slate-500">
                  View performance
                </span>
              </span>

              <span className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-emerald-500">
                →
              </span>
            </Link>
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* AI INTELLIGENCE */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="AI Intelligence"
            description="Overview of your AI-powered content analysis."
            action={
              <Link
                href="/ai-studio"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                Open AI Studio
                <span>→</span>
              </Link>
            }
          />

          <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              {
                label: "Total Content",
                value: data.total,
                description: "All content",
                icon: "📚",
                bg: "bg-slate-50",
              },
              {
                label: "AI Ready",
                value: data.aiReady,
                description: "Analysis available",
                icon: "✨",
                bg: "bg-emerald-50",
              },
              {
                label: "AI Coverage",
                value: `${aiCoverage}%`,
                description: "Content analyzed",
                icon: "🎯",
                bg: "bg-indigo-50",
              },
              {
                label: "AI Pending",
                value: data.aiPending,
                description: "Awaiting analysis",
                icon: "⏳",
                bg: "bg-amber-50",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-white p-4 transition hover:border-slate-200 hover:shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 sm:text-sm">
                    {item.label}
                  </p>

                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm ${item.bg}`}
                  >
                    {item.icon}
                  </span>
                </div>

                <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  {item.value}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                label: "Top Category",
                value: data.topCategory || "—",
                description: "Most analyzed content type",
                icon: "🏷️",
              },
              {
                label: "Top Tone",
                value: data.topTone || "—",
                description: "Most common content tone",
                icon: "🎨",
              },
              {
                label: "Avg. AI Confidence",
                value: `${data.averageConfidence}%`,
                description: "Across analyzed content",
                icon: "📈",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-base shadow-sm">
                  {item.icon}
                </span>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">
                    {item.label}
                  </p>

                  <p className="mt-1 truncate text-base font-bold text-slate-800">
                    {item.value}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* AI INSIGHT */}

          <div className="mt-4 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
              🧠
            </div>

            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">
                AI Insight
              </p>

              {data.aiReady > 0 ? (
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Most analyzed content is{" "}
                  <span className="font-semibold text-slate-900">
                    {data.topCategory || "General"}
                  </span>{" "}
                  with a dominant{" "}
                  <span className="font-semibold text-slate-900">
                    {data.topTone || "Neutral"}
                  </span>{" "}
                  tone and an average AI confidence of{" "}
                  <span className="font-semibold text-slate-900">
                    {data.averageConfidence}%
                  </span>.
                </p>
              ) : (
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  No AI analysis is available yet. Analyze your content to
                  generate intelligence insights.
                </p>
              )}
            </div>
          </div>

          {/* AI STATUS */}

          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100">
                ⚡
              </span>

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  AI Analysis Status
                </p>

                <p className="mt-0.5 text-xs text-slate-500">
                  Real video analysis using your local AI pipeline.
                </p>
              </div>
            </div>

            <span
              className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                data.aiReady > 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  data.aiReady > 0
                    ? "bg-emerald-500"
                    : "bg-slate-400"
                }`}
              />

              {data.aiReady > 0 ? "AI Active" : "No Analysis Yet"}
            </span>
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* ACTION NEEDED */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Action Needed"
            description="Content that needs your attention."
            action={
              <Link
                href="/content-library"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                Content Library
                <span>→</span>
              </Link>
            }
          />

          {(data.actionNeeded.length > 0 ||
            data.retryablePublications.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {data.actionNeeded.length > 0 && (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  {data.actionNeeded.length} Content Items
                </span>
              )}

              {data.retryablePublications.length > 0 && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                  {data.retryablePublications.length} Failed Publications
                </span>
              )}
            </div>
          )}

          {/* FAILED PUBLICATIONS */}

          {data.retryablePublications.length > 0 && (
            <div className="mt-5">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-sm">
                  ⚠️
                </span>

                <h3 className="text-sm font-bold text-slate-800">
                  Failed Publications
                </h3>
              </div>

              <div className="space-y-3">
                {data.retryablePublications.map((publication) => (
                  <div
                    key={publication.id}
                    className="flex flex-col gap-4 rounded-xl border border-red-100 bg-red-50/30 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-base">
                        !
                      </span>

                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-900">
                          {publication.title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Failed · {publication.attempt_count} attempt(s)
                        </p>

                        {publication.error_message && (
                          <p className="mt-2 break-words text-xs leading-5 text-red-600">
                            {publication.error_message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 sm:pl-3">
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          publication.previewOnly === true ||
                          retryingContentId !== null
                        }
                        loading={
                          retryingContentId === publication.content_id
                        }
                        onClick={() =>
                          onRetryPublication(publication.content_id)
                        }
                      >
                        {publication.previewOnly
                          ? "Retry Preview (Disabled)"
                          : "Retry Publication"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {retryMessage && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              {retryMessage}
            </div>
          )}

          {/* CONTENT ACTIONS */}

          <div className="mt-5 space-y-3">
            {data.actionNeeded.length === 0 &&
            data.retryablePublications.length === 0 ? (
              <EmptyState
                icon="✅"
                title="Everything is up to date"
                description="No content currently needs your attention."
              />
            ) : (
              data.actionNeeded.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        item.status === "uploaded"
                          ? "bg-blue-50"
                          : "bg-amber-50"
                      }`}
                    >
                      {item.status === "uploaded" ? "📤" : "📅"}
                    </span>

                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {item.status === "uploaded"
                          ? "AI analysis / content preparation needed"
                          : "Ready to be scheduled"}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/content-library/${item.id}`}
                    className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    {item.status === "uploaded" ? "Analyze" : "Schedule"}
                    <span className="ml-2">→</span>
                  </Link>
                </div>
              ))
            )}
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* PUBLISHING ACTIVITY */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Publishing Activity"
            description="Recently published content."
            action={
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                View Analytics
                <span>→</span>
              </Link>
            }
          />

          <div className="mt-5">
            {data.publishingActivity.length === 0 ? (
              <EmptyState
                icon="🚀"
                title="Nothing published yet"
                description="Your published content activity will appear here."
              />
            ) : (
              <div className="space-y-3">
                {data.publishingActivity.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-4 transition hover:border-slate-200 hover:bg-white sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-base">
                        🚀
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          Published{" "}
                          {item.published_at
                            ? formatDate(item.published_at)
                            : ""}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Published
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* UPCOMING SCHEDULE */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Upcoming Schedule"
            description="Your upcoming scheduled content."
            action={
              <Link
                href="/calendar"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                View Calendar
                <span>→</span>
              </Link>
            }
          />

          <div className="mt-5">
            {data.upcoming.length === 0 ? (
              <EmptyState
                icon="🗓️"
                title="No upcoming scheduled content"
                description="Your upcoming schedule will appear here once content is scheduled."
                action={
                  <Link
                    href="/content-library"
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Go to Content Library →
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {data.upcoming.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 transition hover:border-violet-200 hover:bg-violet-50/20 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-base">
                        📅
                      </span>

                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {item.scheduled_for
                            ? formatDate(item.scheduled_for)
                            : "No date"}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={`/content-library/${item.id}`}
                      className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:bg-violet-50"
                    >
                      Manage
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* -------------------------------------------------- */}
        {/* RECENT CONTENT */}
        {/* -------------------------------------------------- */}

        <section className={`${cardClass} ${sectionPadding}`}>
          <SectionHeading
            title="Recent Content"
            description="Latest activity in your content library."
            action={
              <Link
                href="/content-library"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
              >
                View All
                <span>→</span>
              </Link>
            }
          />

          <div className="mt-5">
            {data.recent.length === 0 ? (
              <EmptyState
                icon="📂"
                title="No content yet"
                description="Upload your first content item to get started."
                action={
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setIsUploadOpen(true)}
                  >
                    + Upload Content
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {data.recent.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-100 p-4 transition hover:border-slate-200 hover:shadow-sm lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-base">
                        🎬
                      </span>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {item.created_at
                            ? formatDate(item.created_at)
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClass(
                          item.status
                        )}`}
                      >
                        {getStatusLabel(item.status)}
                      </span>

                      {item.status === "uploaded" && (
                        <Link
                          href={`/content-library/${item.id}`}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Analyze
                        </Link>
                      )}

                      {item.status === "ready" && (
                        <Link
                          href={`/content-library/${item.id}`}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Schedule
                        </Link>
                      )}

                      {item.status === "scheduled" && (
                        <Link
                          href="/calendar"
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          View Schedule
                        </Link>
                      )}

                      {item.status === "published" && (
                        <Link
                          href={`/content-library/${item.id}`}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          View Published
                        </Link>
                      )}

                      <Link
                        href={`/content-library/${item.id}`}
                        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                      >
                        Manage
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* UPLOAD MODAL */}
      {uploadModal}
    </>
  );
}