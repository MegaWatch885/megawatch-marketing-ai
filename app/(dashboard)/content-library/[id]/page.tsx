"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getContentById,
  deleteContent,
  updateContentStatus,
  scheduleContent,
  publishContent,
} from "@/services/content.service";



import type {
  RepurposePlatform,
  RepurposedContent,
} from "@/services/ai/provider";
import { deleteVideo, getVideoUrl } from "@/services/storage.service";
import StatusBadge from "@/components/content/status-badge";
import Button from "@/components/ui/button";
import { getAIAnalysis } from "@/services/ai.service";

export default function ContentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { id } = use(params);

  const [item, setItem] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [scheduledDate, setScheduledDate] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    "instagram",
  ]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);

  const [repurposeLoading, setRepurposeLoading] =
    useState<RepurposePlatform | null>(null);

  const [repurposedItems, setRepurposedItems] =
    useState<RepurposedContent[]>([]);

  const [repurposeError, setRepurposeError] =
    useState<string | null>(null);

  const [permalinkLoading, setPermalinkLoading] = useState(false);

  type RepurposingHistoryItem = RepurposedContent & {
    id: string;
    created_at: string;
  };

  const [repurposingHistory, setRepurposingHistory] =
    useState<RepurposingHistoryItem[]>([]);
  const [historyFilter, setHistoryFilter] = useState<
    "all" | "instagram_reels" | "youtube_shorts"
  >("all");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  // AI generation feedback
  const [aiLoading, setAiLoading] = useState(false);
  const [manualText, setManualText] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [aiFeedback, setAiFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);


  async function loadData() {
    try {
      const data = await getContentById(id);
      setItem(data);

      const ai = await getAIAnalysis(id);
      setAnalysis(ai);

      // Load latest repurposed content
      const response = await fetch(
        `/api/content/${id}/repurposes`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Failed to load saved repurposed content."
        );
      }

      setRepurposedItems(result.content ?? []);

      // Load complete repurposing history
      await loadRepurposingHistory(id);
    } catch (error) {
      console.error("Detail page load error:", error);
    }
  }




  useEffect(() => {
    if (id) {
      loadData();
    }
  }, [id]);

  useEffect(() => {
    async function loadVideoUrl() {
      if (!item?.storage_key) return;

      try {
        setVideoLoading(true);
        const url = await getVideoUrl(item.storage_key);
        setVideoUrl(url);
      } catch (error) {
        console.error("Video URL error:", error);
        setVideoUrl(null);
      } finally {
        setVideoLoading(false);
      }
    }

    loadVideoUrl();
  }, [item?.storage_key]);


  async function handleStatusChange(status: string) {
    if (!item || statusLoading || deleteLoading || publishLoading) return;

    if (status === "published") {
      setActionFeedback({
        type: "error",
        message:
          "Use the Publish button to publish to Instagram. Do not set Published manually.",
      });
      return;
    }

    try {
      setStatusLoading(true);
      setActionFeedback(null);

      const updated = await updateContentStatus(item.id, status);
      setItem(updated);

      setActionFeedback({
        type: "success",
        message: `Status changed to ${status}.`,
      });
    } catch (error) {
      console.error("Status update error:", error);

      setActionFeedback({
        type: "error",
        message: "Status could not be updated. Please try again.",
      });
    } finally {
      setStatusLoading(false);
    }
  }


  async function handleDelete() {
    if (!item || deleteLoading || statusLoading || publishLoading) return;

    const confirmed = window.confirm("Delete this content?");

    if (!confirmed) return;

    try {
      setDeleteLoading(true);
      setActionFeedback(null);

      await deleteVideo(item.storage_key);
      await deleteContent(item.id);
      router.push("/content-library");
    } catch (error) {
      console.error("Delete error:", error);

      setActionFeedback({
        type: "error",
        message: "Content could not be deleted. Please try again.",
      });
    } finally {
      setDeleteLoading(false);
    }
  }


  async function handleGenerateAI() {
    if (!item || aiLoading) return;

    try {
      setAiLoading(true);
      setAiFeedback(null);

      const response = await fetch("/api/ai/analyze-video", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contentId: item.id, }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Text-based AI analysis failed."
        );
      }

      setAnalysis(result.analysis);

      const updated = await updateContentStatus(
        item.id,
        "ready"
      );

      setItem(updated);

      setAiFeedback({
        type: "success",
        message: "Text-based AI analysis generated successfully.",
      });
    } catch (error) {
      console.error("Text-based AI analysis error:", error);

      setAiFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "AI analysis could not be generated. Please try again.",
      });
    } finally {
      setAiLoading(false);
    }
  }



  async function handleRepurpose(platform: RepurposePlatform) {
    if (!item || repurposeLoading) return;

    try {
      setRepurposeLoading(platform);
      setRepurposeError(null);

      const response = await fetch("/api/ai/repurpose", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contentId: item.id,
          platform,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Content repurposing failed."
        );
      }

      setRepurposedItems((previous) => [
        result.content,
        ...previous,
      ]);
    } catch (error) {
      console.error("Repurposing error:", error);

      setRepurposeError(
        error instanceof Error
          ? error.message
          : "Could not repurpose content."
      );
    } finally {
      setRepurposeLoading(null);
    }
  }

  async function loadRepurposingHistory(contentId: string) {
    setHistoryLoading(true);
    setHistoryError(null);

    try {
      const response = await fetch(
        `/api/content/${contentId}/repurposes/history`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Could not load repurposing history."
        );
      }

      setRepurposingHistory(result.content ?? []);
    } catch (error) {
      console.error("History loading failed:", error);
      setHistoryError("History load nahi hui. Please try again.");
    } finally {
      setHistoryLoading(false);
    }
  }



  async function handleSchedule() {
    if (!item || !scheduledDate || selectedPlatforms.length === 0) {
      setActionFeedback({
        type: "error",
        message: "Please select a date, time, and at least one platform.",
      });
      return;
    }

    try {
      setActionFeedback(null);

      const scheduledFor = new Date(scheduledDate).toISOString();

      const updated = await scheduleContent(
        item.id,
        scheduledFor,
        selectedPlatforms
      );

      setItem(updated);

      setActionFeedback({
        type: "success",
        message: `Content scheduled for ${selectedPlatforms.join(", ")}.`,
      });
    } catch (error) {
      console.error("Schedule error:", error);

      setActionFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Scheduling failed. Please try again.",
      });
    }
  }



  async function handlePublish() {
    if (!item || publishLoading || statusLoading || deleteLoading) return;

    try {
      setPublishLoading(true);
      setActionFeedback(null);

      const response = await fetch("/api/instagram/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contentId: item.id, }),
      });

      const result = await response.json();

      if (response.status === 202) {
        setActionFeedback({
          type: "success",
          message:
            "Instagram has accepted your Reel. It is still processing—please wait and check Instagram before trying again.",
        });
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Instagram could not publish this Reel."
        );
      }

      // Reload the saved content after Instagram confirms publication.
      const refreshedItem = await getContentById(item.id);
      setItem(refreshedItem);

      setActionFeedback({
        type: "success",
        message: result.warning
          ? result.warning
          : "Instagram confirmed that your Reel was published.",
      });
    } catch (error) {
      console.error("Instagram publish error:", error);

      setActionFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Publishing failed. Check Instagram before retrying.",
      });
    } finally {
      setPublishLoading(false);
    }
  }


  async function handleGetInstagramPermalink() {
    if (!item?.instagram_media_id || permalinkLoading) return;

    try {
      setPermalinkLoading(true);
      setActionFeedback(null);

      const response = await fetch("/api/instagram/permalink", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentId: item.id,
          manualText,
        }),
        cache: "no-store",
      });

      const result = await response.json();

      console.log("Instagram permalink API result:", result);

      if (!response.ok || !result.success || !result.permalink) {
        throw new Error(
          result.error || "Instagram permalink was not returned."
        );
      }

      // Update the UI immediately using the API response.
      setItem((previous: any) =>
        previous
          ? { ...previous, permalink: result.permalink }
          : previous
      );

      setActionFeedback({
        type: "success",
        message: "Instagram Reel link retrieved successfully.",
      });
    } catch (error) {
      console.error("Permalink retrieval error:", error);

      setActionFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not retrieve the Instagram Reel link.",
      });
    } finally {
      setPermalinkLoading(false);
    }
  }



  if (!item) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-56 rounded-lg bg-slate-200" />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-80 rounded-2xl bg-slate-200 lg:col-span-2" />
            <div className="h-80 rounded-2xl bg-slate-200" />
          </div>
          <div className="h-64 rounded-2xl bg-slate-200" />
        </div>
        <p className="text-center text-sm text-slate-500">
          Loading content details...
        </p>
      </div>
    );
  }

  const formattedDate = (date: string | null | undefined) =>
    date
      ? new Date(date).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
      : "Not available";

  const analysisFields = [
    { label: "Category", value: analysis?.category },
    { label: "Tone", value: analysis?.tone },
    { label: "Topic", value: analysis?.topic },
    { label: "Audience", value: analysis?.audience_cues },
    { label: "Platform Fit", value: analysis?.platform_fit },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-10">

      {/* HEADER */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={() => router.push("/content-library")}
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
          >
            <span aria-hidden="true">←</span>
            Back to Content Library
          </button>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Content Details
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your content, AI analysis and publishing workflow.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={item.status} />
        </div>
      </div>

      {/* ACTION FEEDBACK */}
      {actionFeedback && (
        <div
          className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${actionFeedback.type === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-red-200 bg-red-50 text-red-800"
            }`}
          role="alert"
        >
          <div>
            <p className="font-semibold">
              {actionFeedback.type === "success"
                ? "Action successful"
                : "Action failed"}
            </p>
            <p className="mt-1 text-sm">{actionFeedback.message}</p>
          </div>

          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="rounded-lg px-2 py-1 text-sm hover:bg-black/5"
            aria-label="Dismiss action message"
          >
            ✕
          </button>
        </div>
      )}

      {/* MAIN CONTENT */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

        {/* LEFT COLUMN */}
        <div className="space-y-6 xl:col-span-2">

          {/* VIDEO PREVIEW */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Video Preview
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Preview your uploaded content
                </p>
              </div>

              <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                Original Video
              </span>
            </div>

            <div className="flex min-h-[280px] items-center justify-center bg-slate-950 sm:min-h-[420px]">
              {videoLoading ? (
                <div className="text-center text-sm text-slate-300">
                  <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-500 border-t-white" />
                  Loading video...
                </div>
              ) : videoUrl ? (
                <video
                  src={videoUrl}
                  controls
                  preload="metadata"
                  className="max-h-[600px] w-full object-contain"
                />
              ) : (
                <div className="px-6 text-center text-slate-400">
                  <div className="mb-3 text-4xl">▶</div>
                  <p className="font-medium">Video unavailable</p>
                  <p className="mt-1 text-xs text-slate-500">
                    The video preview could not be loaded.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* CONTENT INFORMATION */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-slate-900">
                Content Information
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Basic information about this content.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Content Title
                </p>
                <h3 className="text-xl font-bold text-slate-900">
                  {item.title || "Untitled Content"}
                </h3>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Created At
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formattedDate(item.created_at)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Current Status
                  </p>
                  <div className="mt-2">
                    <StatusBadge status={item.status} />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Scheduled For
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formattedDate(item.scheduled_for)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">
                    Published At
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formattedDate(item.published_at)}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Storage Path
                </p>
                <div className="break-all rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-600">
                  {item.storage_key || "No storage path available"}
                </div>
              </div>

              {item.scheduled_for && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Raw Schedule Value
                  </p>
                  <code className="block break-all rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    {item.scheduled_for}
                  </code>
                </div>
              )}

              {/* INSTAGRAM PERMALINK */}
              {item.permalink ? (
                <a
                  href={item.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pink-700"
                >
                  View on Instagram
                  <span aria-hidden="true">↗</span>
                </a>
              ) : item.instagram_media_id ? (
                <button
                  type="button"
                  onClick={handleGetInstagramPermalink}
                  disabled={permalinkLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-4 py-2.5 text-sm font-semibold text-pink-700 transition hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {permalinkLoading
                    ? "Retrieving link..."
                    : "Retrieve Instagram Link"}
                </button>
              ) : null}
            </div>
          </section>

          {/* AI ANALYSIS */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-lg">
                    ✦
                  </span>
                  <h2 className="text-lg font-semibold text-slate-900">
                    AI Analysis
                  </h2>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  AI-generated insights for your content.
                </p>
              </div>

              {analysis && (
                <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Analysis Available
                </span>
              )}
            </div>

            {aiFeedback && (
              <div
                className={`mb-5 flex items-start justify-between gap-4 rounded-xl border p-4 ${aiFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
                  }`}
                role="alert"
              >
                <div>
                  <p className="font-semibold">
                    {aiFeedback.type === "success"
                      ? "AI analysis ready"
                      : "AI generation failed"}
                  </p>
                  <p className="mt-1 text-sm">{aiFeedback.message}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setAiFeedback(null)}
                  className="rounded-lg px-2 py-1 hover:bg-black/5"
                  aria-label="Dismiss AI message"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="manual-analysis-text"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Additional Context
                  <span className="ml-2 font-normal text-slate-400">
                    (Optional)
                  </span>
                </label>

                <textarea
                  id="manual-analysis-text"
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="Paste a transcript, describe the scene, or enter context for your social media content..."
                  rows={5}
                  maxLength={20000}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                />

                <p className="mt-2 text-xs text-slate-400">
                  Add a transcript or description to provide extra context.
                  Maximum 20,000 characters.
                </p>
              </div>

              <Button
                type="button"
                onClick={handleGenerateAI}
                loading={aiLoading}
              >
                {aiLoading
                  ? "Analyzing Text..."
                  : analysis
                    ? "Re-analyze with AI"
                    : "Analyze Text with AI"}
              </Button>
            </div>

            {analysis ? (
              <div className="mt-6 space-y-5 border-t border-slate-100 pt-6">
                <div className="grid gap-3 sm:grid-cols-2">
                  {analysisFields.map((field) => (
                    <div
                      key={field.label}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {field.label}
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-800">
                        {field.value || "—"}
                      </p>
                    </div>
                  ))}

                  <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">
                      AI Confidence
                    </p>
                    <p className="mt-2 text-2xl font-bold text-indigo-700">
                      {analysis?.confidence ?? "—"}
                      {analysis?.confidence != null ? "%" : ""}
                    </p>
                  </div>
                </div>

                {[
                  { label: "Caption 1", value: analysis?.caption_1 },
                  { label: "Caption 2", value: analysis?.caption_2 },
                  { label: "Caption 3", value: analysis?.caption_3 },
                  { label: "Hashtags", value: analysis?.hashtags },
                  { label: "Call to Action", value: analysis?.cta },
                ].map((field) => (
                  <div
                    key={field.label}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                      {field.label}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {field.value || "—"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                <div className="mb-2 text-2xl">✦</div>
                <p className="font-medium text-slate-700">
                  No AI analysis available
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Run an AI analysis to see content insights here.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">

          {/* STATUS MANAGEMENT */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Publishing Controls
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage your content status and publishing.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="content-status"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Content Status
                </label>

                <select
                  id="content-status"
                  value={item.status}
                  disabled={statusLoading || deleteLoading || publishLoading}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 disabled:opacity-50"
                >
                  <option value="uploaded">Uploaded</option>
                  <option value="processing">Processing</option>
                  <option value="ready">Ready</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>

              {item.status !== "published" && (
                <div className="rounded-xl border border-pink-100 bg-pink-50 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-pink-600">
                      ◎
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Instagram Publishing
                      </p>
                      <p className="text-xs text-slate-500">
                        Publish this Reel to Instagram
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    onClick={handlePublish}
                    loading={publishLoading}
                    disabled={statusLoading || deleteLoading}
                  >
                    Publish
                  </Button>

                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    If Instagram is still processing your Reel, check its
                    status before attempting another publish.
                  </p>
                </div>
              )}

              {item.status === "published" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-semibold text-emerald-800">
                    Content Published
                  </p>
                  <p className="mt-1 text-sm text-emerald-700">
                    This content is marked as published.
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* SCHEDULE CONTENT */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-xl">
                ◷
              </span>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Schedule Content
                </h2>
                <p className="text-xs text-slate-500">
                  Plan your publishing time
                </p>
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-3 text-sm font-semibold text-slate-700">
                Select Platforms
              </p>

              <div className="space-y-2">
                {[
                  { id: "instagram", label: "Instagram", enabled: true },
                  { id: "facebook", label: "Facebook", enabled: false },
                  { id: "pinterest", label: "Pinterest", enabled: false },
                  { id: "snapchat", label: "Snapchat", enabled: false },
                ].map((platform) => (
                  <label
                    key={platform.id}
                    className={`flex items-center justify-between rounded-xl border p-3 transition ${platform.enabled
                      ? "cursor-pointer border-slate-200 hover:border-indigo-200 hover:bg-indigo-50/40"
                      : "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={selectedPlatforms.includes(platform.id)}
                        disabled={!platform.enabled}
                        onChange={(e) => {
                          setSelectedPlatforms((previous) =>
                            e.target.checked
                              ? [...previous, platform.id]
                              : previous.filter((id) => id !== platform.id)
                          );
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />

                      <span className="text-sm font-medium text-slate-700">
                        {platform.label}
                      </span>
                    </div>

                    {!platform.enabled && (
                      <span className="rounded-full bg-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-500">
                        Coming Soon
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <label
                htmlFor="scheduled-date"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Schedule Date & Time
              </label>

              <input
                id="scheduled-date"
                type="datetime-local"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
              />
            </div>

            <div className="mt-4">
              <Button
                type="button"
                block
                onClick={handleSchedule}
                disabled={!scheduledDate || selectedPlatforms.length === 0}
              >
                Schedule Content
              </Button>
            </div>
          </section>
        </div>
      </div>

      {/* REPURPOSE CONTENT */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-xl">
                ✦
              </span>
              <h2 className="text-lg font-semibold text-slate-900">
                Repurpose Content
              </h2>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Generate platform-specific content from this video using your
              local AI model.
            </p>
          </div>

          {repurposeLoading && (
            <span className="w-fit rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700">
              Generating content...
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleRepurpose("instagram_reels")}
            disabled={repurposeLoading !== null}
            className="flex items-center justify-between rounded-xl border border-pink-200 bg-pink-50 p-4 text-left transition hover:border-pink-300 hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div>
              <p className="font-semibold text-pink-800">
                Instagram Reels
              </p>
              <p className="mt-1 text-xs text-pink-600">
                Create a Reel-ready version
              </p>
            </div>
            <span className="text-xl text-pink-600">◎</span>
          </button>

          <button
            type="button"
            onClick={() => handleRepurpose("youtube_shorts")}
            disabled={repurposeLoading !== null}
            className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-left transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div>
              <p className="font-semibold text-red-800">
                YouTube Shorts
              </p>
              <p className="mt-1 text-xs text-red-600">
                Create a Shorts-ready version
              </p>
            </div>
            <span className="text-xl text-red-600">▶</span>
          </button>
        </div>

        {repurposeError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {repurposeError}
          </div>
        )}

        {repurposedItems.length > 0 && (
          <div className="mt-6 space-y-4">
            <div className="border-t border-slate-100 pt-5">
              <h3 className="font-semibold text-slate-900">
                Generated Content
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Your recently generated versions.
              </p>
            </div>

            {repurposedItems.map((content, index) => (
              <div
                key={`${content.contentId}-${content.platform}-${index}`}
                className="rounded-xl border border-slate-200 p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${content.platform === "instagram_reels"
                      ? "bg-pink-50 text-pink-700"
                      : "bg-red-50 text-red-700"
                      }`}
                  >
                    {content.platform === "instagram_reels"
                      ? "Instagram Reels"
                      : "YouTube Shorts"}
                  </span>

                  <span className="text-xs text-slate-400">
                    Generated Content
                  </span>
                </div>

                {[
                  { label: "Title", value: content.title },
                  { label: "Hook", value: content.hook },
                  { label: "Caption", value: content.caption },
                  { label: "Hashtags", value: content.hashtags },
                  { label: "Call to Action", value: content.cta },
                  { label: "Why This Fits", value: content.reason },
                ].map((field) => (
                  <div key={field.label} className="mb-4 last:mb-0">
                    <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                      {field.label}
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {field.value || "—"}
                    </p>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(
                      `${content.title}\n\n${content.hook}\n\n${content.caption}\n\n${content.hashtags}\n\n${content.cta}`
                    )
                  }
                  className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Copy All Content
                </button>
              </div>
            ))}
          </div>
        )}

        {repurposedItems.length === 0 && !repurposeLoading && (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
            <p className="font-medium text-slate-700">
              No generated content yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Choose a platform above to generate your first version.
            </p>
          </div>
        )}
      </section>

      {/* REPURPOSING HISTORY */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Saved Repurposing History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              View and copy previously generated versions.
            </p>
          </div>

          <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {repurposingHistory.length} Saved Versions
          </span>
        </div>

        {/* FILTERS */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: "all", label: "All" },
            { id: "instagram_reels", label: "Instagram Reels" },
            { id: "youtube_shorts", label: "YouTube Shorts" },
          ].map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() =>
                setHistoryFilter(
                  filter.id as
                  | "all"
                  | "instagram_reels"
                  | "youtube_shorts"
                )
              }
              className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${historyFilter === filter.id
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {historyLoading && (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading saved history...
          </div>
        )}

        {historyError && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {historyError}
          </div>
        )}

        {!historyLoading &&
          !historyError &&
          repurposingHistory.filter(
            (entry) =>
              historyFilter === "all" ||
              entry.platform === historyFilter
          ).length === 0 && (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <p className="font-medium text-slate-700">
                No saved versions found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Generated versions will appear here.
              </p>
            </div>
          )}

        {!historyLoading &&
          repurposingHistory
            .filter(
              (entry) =>
                historyFilter === "all" ||
                entry.platform === historyFilter
            )
            .map((entry) => (
              <div
                key={entry.id}
                className="mt-4 rounded-xl border border-slate-200 p-5 transition hover:border-indigo-200"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${entry.platform === "instagram_reels"
                      ? "bg-pink-50 text-pink-700"
                      : "bg-red-50 text-red-700"
                      }`}
                  >
                    {entry.platform === "instagram_reels"
                      ? "Instagram Reels"
                      : "YouTube Shorts"}
                  </span>

                  <span className="text-xs text-slate-400">
                    {formattedDate(entry.created_at)}
                  </span>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    { label: "Title", value: entry.title },
                    { label: "Hook", value: entry.hook },
                    { label: "Caption", value: entry.caption },
                    { label: "Hashtags", value: entry.hashtags },
                    { label: "Call to Action", value: entry.cta },
                    { label: "Why This Fits", value: entry.reason },
                  ].map((field) => (
                    <div key={field.label}>
                      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                        {field.label}
                      </p>
                      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {field.value || "—"}
                      </p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const text = [
                      entry.title,
                      entry.hook,
                      entry.caption,
                      entry.hashtags,
                      entry.cta,
                    ]
                      .filter(Boolean)
                      .join("\n\n");

                    try {
                      await navigator.clipboard.writeText(text);
                    } catch (error) {
                      console.error("Copy failed:", error);
                      setHistoryError("Copy failed. Please try again.");
                    }
                  }}
                  className="mt-5 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Copy This Version
                </button>
              </div>
            ))}
      </section>

      {/* DANGER ZONE */}
      <section className="rounded-2xl border border-red-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-red-700">
              Danger Zone
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Permanently delete this content and its stored video.
              This action cannot be undone.
            </p>
          </div>

          <Button
            type="button"
            variant="danger"
            onClick={handleDelete}
            loading={deleteLoading}
            disabled={statusLoading || publishLoading}
          >
            Delete Content
          </Button>
        </div>
      </section>
    </div>
  );
}

