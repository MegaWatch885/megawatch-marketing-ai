
"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  Camera,
  Users,
  Image,
  Clapperboard,
  Sparkles,
  CalendarDays,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  ExternalLink,
  Brain,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import StatusBadge from "./status-badge";
import { getVideoUrl } from "@/services/storage.service";

type Platform =
  | "instagram"
  | "facebook"
  | "snapchat"
  | "pinterest";

type PublicationStatus = {
  status: string | null;
  error: string | null;
};

type PlatformStatuses = Record<Platform, PublicationStatus>;

interface Props {
  item: any;
  activePlatform: Platform;
  layout?: "grid" | "list";
}

const initialStatuses: PlatformStatuses = {
  instagram: { status: null, error: null },
  facebook: { status: null, error: null },
  snapchat: { status: null, error: null },
  pinterest: { status: null, error: null },
};

const supportedPlatforms: Platform[] = ["instagram", "facebook"];

const platformConfig: Record<
  Platform,
  {
    label: string;
    icon: LucideIcon;
    color: string;
    background: string;
    button: string;
  }
> = {
  instagram: {
    label: "Instagram",
    icon: Camera,
    color: "text-pink-600",
    background: "bg-pink-50",
    button: "border-pink-200 text-pink-700 hover:bg-pink-50",
  },
  facebook: {
    label: "Facebook",
    icon: Users,
    color: "text-blue-600",
    background: "bg-blue-50",
    button: "border-blue-200 text-blue-700 hover:bg-blue-50",
  },
  snapchat: {
    label: "Snapchat",
    icon: Camera,
    color: "text-amber-600",
    background: "bg-amber-50",
    button: "border-amber-200 text-amber-700 hover:bg-amber-50",
  },
  pinterest: {
    label: "Pinterest",
    icon: Image,
    color: "text-red-600",
    background: "bg-red-50",
    button: "border-red-200 text-red-700 hover:bg-red-50",
  },
};

export default function ContentCard({
  item,
  layout = "grid",
}: Props) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState(false);
  const [videoLoading, setVideoLoading] = useState(true);

  const [publishingPlatform, setPublishingPlatform] =
    useState<Platform | null>(null);

  const [publishMessage, setPublishMessage] = useState("");
  const [publishError, setPublishError] = useState("");

  const [platformStatuses, setPlatformStatuses] =
    useState<PlatformStatuses>(initialStatuses);

  const [loadingPlatformStatus, setLoadingPlatformStatus] =
    useState(true);

  const aiData = Array.isArray(item.content_ai)
    ? item.content_ai[0] ?? null
    : item.content_ai ?? null;

  const hasAI = Boolean(aiData);

  const confidence = Math.min(
    100,
    Math.max(0, Number(aiData?.confidence) || 0)
  );

  // VIDEO PREVIEW
  useEffect(() => {
    let cancelled = false;

    async function loadVideoUrl() {
      setVideoLoading(true);
      setVideoError(false);

      if (!item.storage_key) {
        setVideoUrl(null);
        setVideoLoading(false);
        return;
      }

      try {
        const url = await getVideoUrl(item.storage_key);

        if (!cancelled) {
          setVideoUrl(url);
        }
      } catch (error) {
        console.error("Video URL error:", error);

        if (!cancelled) {
          setVideoError(true);
        }
      } finally {
        if (!cancelled) {
          setVideoLoading(false);
        }
      }
    }

    loadVideoUrl();

    return () => {
      cancelled = true;
    };
  }, [item.storage_key]);

  // LOAD PLATFORM PUBLICATION STATUSES
  const loadPlatformStatuses = useCallback(async () => {
    const response = await fetch(
      `/api/platform-publications/status?contentId=${encodeURIComponent(item.id)}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Could not load platform publication statuses.");
    }

    const result = await response.json();

    const nextStatuses: PlatformStatuses = {
      instagram: { status: null, error: null },
      facebook: { status: null, error: null },
      snapchat: { status: null, error: null },
      pinterest: { status: null, error: null },
    };

    for (const publication of result.publications ?? []) {
      const platform = publication.platform as Platform;

      if (platform in nextStatuses) {
        nextStatuses[platform] = {
          status: publication.status ?? null,
          error: publication.error_message ?? null,
        };
      }
    }

    // Legacy Instagram publication fallback
    if (
      item.status === "published" &&
      item.instagram_media_id &&
      !nextStatuses.instagram.status
    ) {
      nextStatuses.instagram.status = "published";
    }

    setPlatformStatuses(nextStatuses);
  }, [item.id, item.status, item.instagram_media_id]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoadingPlatformStatus(true);

      try {
        await loadPlatformStatuses();
      } catch (error) {
        console.error("Platform status error:", error);

        if (!cancelled) {
          setPublishError(
            "Could not load publication statuses. Please refresh the page."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPlatformStatus(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [loadPlatformStatuses]);

  // PUBLISH CONTENT
  async function handlePublish(platform: Platform) {
    if (!supportedPlatforms.includes(platform)) {
      setPublishError(
        `${platformConfig[platform].label} publishing is not available yet.`
      );
      return;
    }

    const currentStatus = platformStatuses[platform].status;

    if (
      publishingPlatform ||
      currentStatus === "published" ||
      currentStatus === "uploading" ||
      currentStatus === "processing"
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Publish "${item.title}" to ${platformConfig[platform].label}?`
    );

    if (!confirmed) return;

    setPublishingPlatform(platform);
    setPublishMessage("");
    setPublishError("");

    try {
      const endpoint =
        platform === "instagram"
          ? "/api/instagram/publish"
          : "/api/facebook/reels/publish";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentId: item.id }),
      });

      const result = await response.json().catch(() => null);

      if (platform === "facebook" && response.status === 202) {
        setPublishMessage(
          "Facebook is processing this Reel. Please check its status before retrying."
        );

        await loadPlatformStatuses();
        return;
      }

      if (!response.ok || result?.success !== true) {
        throw new Error(
          result?.error || "Publishing could not be confirmed."
        );
      }

      if (platform === "instagram" && response.status === 202) {
        setPublishMessage(
          "Instagram is processing this Reel. Please do not submit it again yet."
        );

        await loadPlatformStatuses();
        return;
      }

      setPublishMessage(
        `${platformConfig[platform].label} accepted the publish request.`
      );

      await loadPlatformStatuses();
    } catch (error) {
      setPublishError(
        error instanceof Error ? error.message : "Publishing failed."
      );
    } finally {
      setPublishingPlatform(null);
    }
  }

  // PLATFORM ACTION
  function renderPlatformAction(platform: Platform) {
    const publication = platformStatuses[platform];
    const status = publication.status;

    const config = platformConfig[platform];
    const Icon = config.icon;

    const isSupported = supportedPlatforms.includes(platform);
    const isPublished = status === "published";

    const isProcessing =
      status === "uploading" || status === "processing";

    const isPublishing = publishingPlatform === platform;
    const isFailed = status === "failed";

    let buttonLabel: string;

    if (isPublished) {
      buttonLabel = "Published";
    } else if (isProcessing) {
      buttonLabel = "Processing";
    } else if (isPublishing) {
      buttonLabel = "Publishing...";
    } else if (loadingPlatformStatus) {
      buttonLabel = "Checking status...";
    } else if (!isSupported) {
      buttonLabel = "Coming soon";
    } else {
      buttonLabel = isFailed ? "Try Publishing Again" : "Publish Reel";
    }

    const disabled =
      !isSupported ||
      loadingPlatformStatus ||
      Boolean(publishingPlatform) ||
      isPublished ||
      isProcessing;


    // LIST VIEW
    return (
      <div
        key={platform}
        className="rounded-xl border border-slate-200/80 bg-white p-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${config.background} ${config.color}`}
            >
              <Icon size={17} />
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">
                {config.label}
              </p>

              <p className="text-[11px] text-slate-400">
                {isPublished
                  ? "Successfully published"
                  : isProcessing
                    ? "Publication in progress"
                    : isFailed
                      ? "Last attempt failed"
                      : !isSupported
                        ? "Integration coming soon"
                        : "Ready to publish"}
              </p>
            </div>
          </div>

          {isPublished ? (
            <span className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} />
              Done
            </span>
          ) : (
            <button
              type="button"
              onClick={() => handlePublish(platform)}
              disabled={disabled}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${isFailed
                ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                : isSupported
                  ? config.button
                  : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
            >
              {isPublishing || isProcessing || loadingPlatformStatus ? (
                <Loader2 size={13} className="animate-spin" />
              ) : isPublished ? (
                <CheckCircle2 size={13} />
              ) : null}

              {buttonLabel}
            </button>
          )}
        </div>

        {publication.error && status === "failed" && (
          <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-xs leading-relaxed text-red-700">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            <span>{publication.error}</span>
          </div>
        )}
      </div>
    );
  }

  if (layout === "list") {
    return (
      <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:border-slate-300 hover:shadow-md">

        <div className="flex flex-col sm:flex-row">

          {/* VIDEO PREVIEW */}
          <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-slate-950 sm:aspect-auto sm:w-56 lg:w-64">
            {videoUrl ? (
              <video
                src={videoUrl}
                controls
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : videoError ? (
              <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-slate-400">
                <AlertCircle size={25} />
                <p className="text-xs font-medium">Video unavailable</p>
              </div>
            ) : (
              <div className="flex min-h-40 h-full flex-col items-center justify-center gap-3 text-slate-400">
                {videoLoading ? (
                  <>
                    <Loader2 size={25} className="animate-spin" />
                    <p className="text-xs">Loading preview...</p>
                  </>
                ) : (
                  <Clapperboard size={28} />
                )}
              </div>
            )}

            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
              <Play size={11} />
              Reel Preview
            </div>
          </div>

          {/* CONTENT DETAILS */}
          <div className="min-w-0 flex-1 space-y-4 p-4 sm:p-5">

            {/* TITLE AND DATE */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-slate-900">
                  {item.title || "Untitled Content"}
                </h3>

                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock3 size={13} />

                  Created{" "}
                  {item.created_at
                    ? format(new Date(item.created_at), "dd MMM yyyy")
                    : "Date unavailable"}
                </p>
              </div>

              <Link
                href={`/content-library/${item.id}`}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                View Details
                <ExternalLink size={13} />
              </Link>
            </div>

            {/* STATUS AND AI */}
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={item.status} />

              {hasAI ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                  <Sparkles size={12} />
                  AI Ready
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                  AI Not Generated
                </span>
              )}

              {hasAI && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                  {confidence}% AI Confidence
                </span>
              )}
            </div>

            {/* AI DETAILS */}
            {aiData && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 sm:grid-cols-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Category
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                    {aiData.category || "—"}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Tone
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                    {aiData.tone || "—"}
                  </p>
                </div>

                <div className="col-span-2 min-w-0 sm:col-span-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Topic
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                    {aiData.topic || "—"}
                  </p>
                </div>
              </div>
            )}

            {/* SCHEDULE */}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CalendarDays size={15} className="shrink-0" />

              <span className="font-medium text-slate-600">
                Scheduled:
              </span>

              <span>
                {item.scheduled_for
                  ? new Date(item.scheduled_for).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                  : "Not Scheduled"}
              </span>
            </div>

            {/* PLATFORM PUBLISHING */}
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Platform Publishing
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Manage individual platform publishing
                  </p>
                </div>

                <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">
                  4 Platforms
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                {renderPlatformAction("instagram")}
                {renderPlatformAction("facebook")}
                {renderPlatformAction("snapchat")}
                {renderPlatformAction("pinterest")}
              </div>

              {publishMessage && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800"
                >
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                  {publishMessage}
                </div>
              )}

              {publishError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {publishError}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/5">

      {/* VIDEO PREVIEW */}
      <div className="relative aspect-video overflow-hidden bg-slate-950">
        {videoUrl ? (
          <video
            src={videoUrl}
            controls
            preload="metadata"
            className="h-full w-full object-cover"
          />
        ) : videoError ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
            <AlertCircle size={27} />
            <p className="text-xs font-medium">Video unavailable</p>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
            {videoLoading ? (
              <>
                <Loader2 size={27} className="animate-spin" />
                <p className="text-xs">Loading video preview...</p>
              </>
            ) : (
              <Clapperboard size={30} />
            )}
          </div>
        )}

        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur">
          <Play size={11} />
          Reel Preview
        </div>
      </div>

      {/* CARD CONTENT */}
      <div className="space-y-4 p-4">

        {/* TITLE */}
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold tracking-tight text-slate-900">
            {item.title || "Untitled Content"}
          </h3>

          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
            <Clock3 size={13} />

            Created{" "}
            {item.created_at
              ? format(new Date(item.created_at), "dd MMM yyyy")
              : "Date unavailable"}
          </p>
        </div>

        {/* STATUS BADGES */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={item.status} />

          {hasAI ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <Sparkles size={12} />
              AI Ready
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
              AI Not Generated
            </span>
          )}
        </div>

        {/* AI INTELLIGENCE */}
        {aiData && (
          <div className="rounded-xl border border-indigo-100/80 bg-gradient-to-br from-indigo-50/80 to-white p-3.5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <Brain size={15} />
                </div>

                <p className="text-xs font-bold text-slate-800">
                  AI Intelligence
                </p>
              </div>

              <span className="text-xs font-bold text-indigo-700">
                {confidence}% confidence
              </span>
            </div>

            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-indigo-100">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                style={{ width: `${confidence}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Category
                </p>

                <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                  {aiData.category || "—"}
                </p>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Tone
                </p>

                <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                  {aiData.tone || "—"}
                </p>
              </div>

              <div className="col-span-2 min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Topic
                </p>

                <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                  {aiData.topic || "—"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SCHEDULE */}
        <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-sm">
            <CalendarDays size={17} />
          </div>

          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Scheduled For
            </p>

            <p className="mt-1 truncate text-xs font-semibold text-slate-700">
              {item.scheduled_for
                ? new Date(item.scheduled_for).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                })
                : "Not Scheduled"}
            </p>
          </div>
        </div>

        {/* PLATFORM PUBLISHING */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Platform Publishing
              </h4>

              <p className="mt-0.5 text-[11px] text-slate-400">
                Manage individual platform publishing
              </p>
            </div>

            <span className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">
              4 Platforms
            </span>
          </div>

          {renderPlatformAction("instagram")}
          {renderPlatformAction("facebook")}
          {renderPlatformAction("snapchat")}
          {renderPlatformAction("pinterest")}

          {publishMessage && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800"
            >
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
              {publishMessage}
            </div>
          )}

          {publishError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700"
            >
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              {publishError}
            </div>
          )}

          {/* VIEW DETAILS */}
          <Link
            href={`/content-library/${item.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 hover:shadow-md active:scale-[0.98]"
          >
            View Content Details
            <ExternalLink size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
