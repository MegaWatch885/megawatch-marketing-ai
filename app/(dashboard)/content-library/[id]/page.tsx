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


import { deleteVideo, getVideoUrl } from "@/services/storage.service";
import StatusBadge from "@/components/content/status-badge";
import Button from "@/components/ui/button";

export default function ContentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { id } = use(params);

  const [item, setItem] = useState<any>(null);
  const [scheduledDate, setScheduledDate] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([
    "instagram",
  ]);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);

  const [permalinkLoading, setPermalinkLoading] = useState(false);

  // AI generation feedback
  const [statusLoading, setStatusLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);


  async function loadData() {
    try {
      const data = await getContentById(id);
      setItem(data);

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

