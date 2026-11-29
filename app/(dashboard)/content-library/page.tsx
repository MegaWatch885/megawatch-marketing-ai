
"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/button";

import ContentCard from "@/components/content/content-card";
import UploadModal from "@/components/content/upload-modal";

import {
  createContent,
  getContent,
  type CreateContentPayload,
} from "@/services/content.service";

import {
  uploadVideo,
  uploadThumbnail,
  deleteVideo,
  deleteThumbnail,
} from "@/services/storage.service";

import {
  Search,
  Film,
  Upload,
  CheckCircle2,
  Clock3,
  CalendarDays,
  Sparkles,
  Camera,
  Users,
  Image,
  X,
  RotateCcw,
  Library,
  LayoutGrid,
  List,

} from "lucide-react";

type Platform = "instagram" | "facebook" | "snapchat" | "pinterest";
type PlatformTab = "all" | Platform;

type Publication = {
  content_id: string;
  platform: Platform;
  status: string;
  error_message?: string | null;
  published_at?: string | null;
};

const platforms: {
  id: PlatformTab;
  label: string;
  available: boolean;
  icon: React.ElementType;
}[] = [
    { id: "all", label: "All Content", available: true, icon: Library },
    { id: "instagram", label: "Instagram", available: true, icon: Camera },
    { id: "facebook", label: "Facebook", available: true, icon: Users },
    { id: "snapchat", label: "Snapchat", available: false, icon: Camera },
    { id: "pinterest", label: "Pinterest", available: false, icon: Image },
  ];


const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-slate-400 focus:ring-4 focus:ring-slate-900/5";

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  background,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  color: string;
  background: string;
}) {
  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">{label}</p>

        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${background} ${color}`}>
          <Icon size={18} strokeWidth={2} />
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-xs font-semibold text-slate-500">
        {label}
      </label>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      >
        {children}
      </select>
    </div>
  );
}

function ContentSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
          <div className="aspect-video animate-pulse bg-slate-100" />

          <div className="space-y-3 p-4">
            <div className="h-5 w-3/4 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-4 w-1/2 animate-pulse rounded-lg bg-slate-100" />

            <div className="flex gap-2">
              <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
              <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
            </div>

            <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ContentLibraryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [aiFilter, setAiFilter] = useState("all");
  const [scheduleFilter, setScheduleFilter] = useState("all");

  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [activePlatform, setActivePlatform] =
    useState<PlatformTab>("all");

  const [publications, setPublications] = useState<Publication[]>([]);
  const [publicationError, setPublicationError] = useState("");

  // LOAD CONTENT
  async function loadData() {
    setLoading(true);
    setPublicationError("");

    try {
      const [contentData, publicationResponse] = await Promise.all([
        getContent(),
        fetch("/api/platform-publications/status", {
          cache: "no-store",
        }),
      ]);

      setItems(contentData || []);

      if (!publicationResponse.ok) {
        throw new Error("Could not load platform publication statuses.");
      }

      const result = await publicationResponse.json();
      setPublications(result.publications || []);
    } catch (error) {
      console.error("Load content error:", error);

      setPublicationError(
        "Some platform statuses could not be loaded. Please refresh the page."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // UPLOAD
  // UPLOAD VIDEO + OPTIONAL THUMBNAIL
  async function handleUpload(
    payload: CreateContentPayload,
    file: File,
    thumbnailFile?: File
  ) {
    let videoPath: string | null = null;
    let thumbnailPath: string | null = null;

    try {
      setFeedback(null);

      // 1. Upload video
      const videoResult = await uploadVideo(file);
      videoPath = videoResult.path;

      // 2. Upload optional thumbnail
      if (thumbnailFile) {
        const thumbnailResult = await uploadThumbnail(thumbnailFile);
        thumbnailPath = thumbnailResult.path;
      }

      // 3. Save content and metadata in database
      await createContent({
        ...payload,
        storage_key: videoPath,
        thumbnail_url: thumbnailPath,
      });
    } catch (error) {
      console.error("Upload error:", error);

      // 4. Cleanup uploaded files if database save fails
      const cleanupTasks: Promise<unknown>[] = [];

      if (thumbnailPath) {
        cleanupTasks.push(deleteThumbnail(thumbnailPath));
      }

      if (videoPath) {
        cleanupTasks.push(deleteVideo(videoPath));
      }

      const cleanupResults = await Promise.allSettled(cleanupTasks);

      cleanupResults.forEach((result) => {
        if (result.status === "rejected") {
          console.error("Storage cleanup failed:", result.reason);
        }
      });

      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Upload failed. Please try again.",
      });

      throw error;
    }

    // 5. Refresh library after successful database save
    await loadData();

    setFeedback({
      type: "success",
      message: thumbnailPath
        ? `"${payload.title}" and its custom thumbnail uploaded successfully.`
        : `"${payload.title}" uploaded successfully.`,
    });
  }

  // PUBLICATION HELPERS
  const publicationFor = (contentId: string, platform: Platform) =>
    publications.find(
      (publication) =>
        publication.content_id === contentId &&
        publication.platform === platform
    );

  const isPublishedOn = (contentId: string, platform: Platform) =>
    publicationFor(contentId, platform)?.status === "published" ||
    (
      platform === "instagram" &&
      items.some(
        (item) =>
          item.id === contentId &&
          item.status === "published" &&
          Boolean(item.instagram_media_id)
      )
    );

  // PLATFORM FILTER
  const platformItems =
    activePlatform === "all"
      ? items
      : items.filter((item) =>
        isPublishedOn(item.id, activePlatform)
      );

  // CONTENT FILTER
  const filteredItems = platformItems.filter((item) => {
    const matchesSearch = item.title
      ?.toLowerCase()
      .includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || item.status === statusFilter;

    const hasAI =
      Array.isArray(item.content_ai) && item.content_ai.length > 0;

    const matchesAI =
      aiFilter === "all" ||
      (aiFilter === "ready" && hasAI) ||
      (aiFilter === "not-ready" && !hasAI);

    const matchesSchedule =
      scheduleFilter === "all" ||
      (scheduleFilter === "scheduled" && Boolean(item.scheduled_for)) ||
      (scheduleFilter === "unscheduled" && !item.scheduled_for);

    return matchesSearch && matchesStatus && matchesAI && matchesSchedule;
  });

  // COUNTS
  const totalCount = platformItems.length;

  const uploadedCount = platformItems.filter(
    (item) => item.status === "uploaded"
  ).length;

  const readyCount = platformItems.filter(
    (item) => item.status === "ready"
  ).length;

  const scheduledCount = platformItems.filter(
    (item) => item.status === "scheduled"
  ).length;

  const publishedCount =
    activePlatform === "all"
      ? platformItems.filter((item) => item.status === "published").length
      : platformItems.filter((item) =>
        isPublishedOn(item.id, activePlatform)
      ).length;

  const aiReadyCount = platformItems.filter(
    (item) =>
      Array.isArray(item.content_ai) && item.content_ai.length > 0
  ).length;

  // CLEAR FILTERS
  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setAiFilter("all");
    setScheduleFilter("all");
  }

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "all" ||
    aiFilter !== "all" ||
    scheduleFilter !== "all";



  function openUpload() {
    setFeedback(null);
    setIsUploadOpen(true);
  }

  return (
    <div className="space-y-7">

      {/* HEADER */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Library size={17} />
            </div>

            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Content Management
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Content Library
          </h1>

          <p className="mt-1.5 text-sm text-slate-500">
            Manage your videos, AI analysis and social media publishing.
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={openUpload}
          className="w-full sm:w-auto"
        >
          <Upload size={17} />
          Upload Reel
        </Button>
      </div>

      {/* PLATFORM TABS */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm">
        <div className="flex gap-1.5 overflow-x-auto">
          {platforms.map((platform) => {
            const isActive = activePlatform === platform.id;
            const Icon = platform.icon;

            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => {
                  setActivePlatform(platform.id);
                  setFeedback(null);
                }}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${isActive
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
              >
                <Icon size={16} />

                {platform.label}

                {!platform.available && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isActive
                      ? "bg-white/15 text-white"
                      : "bg-slate-100 text-slate-500"
                      }`}
                  >
                    Soon
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* FEEDBACK */}
      {feedback && (
        <div
          className={`flex items-start justify-between gap-4 rounded-2xl border p-4 ${feedback.type === "success"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-red-200 bg-red-50 text-red-800"
            }`}
          role="alert"
        >
          <div className="flex items-start gap-3">
            {feedback.type === "success" ? (
              <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            ) : (
              <X size={19} className="mt-0.5 shrink-0" />
            )}

            <div>
              <p className="text-sm font-semibold">
                {feedback.type === "success"
                  ? "Upload successful"
                  : "Something went wrong"}
              </p>

              <p className="mt-1 text-sm opacity-90">
                {feedback.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg p-1 transition hover:bg-black/5"
            aria-label="Dismiss message"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* PUBLICATION WARNING */}
      {publicationError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          <Clock3 size={18} className="mt-0.5 shrink-0" />
          <p>{publicationError}</p>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Content"
          value={totalCount}
          icon={Film}
          color="text-slate-700"
          background="bg-slate-100"
        />

        <StatCard
          label="Uploaded"
          value={uploadedCount}
          icon={Upload}
          color="text-blue-600"
          background="bg-blue-50"
        />

        <StatCard
          label="Ready"
          value={readyCount}
          icon={CheckCircle2}
          color="text-emerald-600"
          background="bg-emerald-50"
        />

        <StatCard
          label="Scheduled"
          value={scheduledCount}
          icon={CalendarDays}
          color="text-violet-600"
          background="bg-violet-50"
        />

        <StatCard
          label="Published"
          value={publishedCount}
          icon={Camera}
          color="text-pink-600"
          background="bg-pink-50"
        />

        <StatCard
          label="AI Ready"
          value={aiReadyCount}
          icon={Sparkles}
          color="text-amber-600"
          background="bg-amber-50"
        />
      </div>

      {/* FILTER PANEL */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Find your content
            </h2>

            <p className="mt-0.5 text-xs text-slate-500">
              Search and filter your uploaded reels.
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-slate-900 sm:mt-0"
            >
              <RotateCcw size={13} />
              Reset filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {/* SEARCH */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-500">
              Search
            </label>

            <div className="relative">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                placeholder="Search by title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>

          <FilterSelect
            label="Content Status"
            value={statusFilter}
            onChange={setStatusFilter}
          >
            <option value="all">All Status</option>
            <option value="uploaded">Uploaded</option>
            <option value="processing">Processing</option>
            <option value="ready">Ready</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
          </FilterSelect>

          <FilterSelect
            label="AI Status"
            value={aiFilter}
            onChange={setAiFilter}
          >
            <option value="all">All AI</option>
            <option value="ready">AI Ready</option>
            <option value="not-ready">AI Not Generated</option>
          </FilterSelect>

          <FilterSelect
            label="Schedule"
            value={scheduleFilter}
            onChange={setScheduleFilter}
          >
            <option value="all">All Schedule</option>
            <option value="scheduled">Scheduled</option>
            <option value="unscheduled">Not Scheduled</option>
          </FilterSelect>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            Showing{" "}
            <span className="font-bold text-slate-800">
              {filteredItems.length}
            </span>{" "}
            of{" "}
            <span className="font-bold text-slate-800">
              {platformItems.length}
            </span>{" "}
            reels
          </p>

          {hasActiveFilters && (
            <span className="text-xs font-medium text-indigo-600">
              Filters applied
            </span>
          )}
        </div>
      </div>

      {/* CONTENT SECTION */}
      <div>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900">
              Your Content
            </h2>

            <p className="mt-0.5 text-xs text-slate-500">
              Your uploaded videos and publishing assets.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
              {filteredItems.length} items
            </span>

            {/* LAYOUT SWITCHER */}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                className={`flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${viewMode === "grid"
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
              >
                <LayoutGrid size={15} />
                Grid
              </button>

              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                className={`flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${viewMode === "list"
                  ? "bg-slate-950 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
              >
                <List size={16} />
                List
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <ContentSkeleton />
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              {hasActiveFilters ? (
                <Search size={27} />
              ) : (
                <Film size={27} />
              )}
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-900">
              {hasActiveFilters
                ? "No matching content"
                : "Your library is waiting"}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
              {hasActiveFilters
                ? "We couldn't find any reels matching your current filters. Try adjusting your search or filters."
                : "Upload your first Reel and start managing your social media content from one place."}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={clearFilters}
                >
                  <RotateCcw size={15} />
                  Clear Filters
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={openUpload}
                >
                  <Upload size={16} />
                  Upload Reel
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={
              viewMode === "grid"
                ? "grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
                : "flex flex-col gap-4"
            }
          >
            {filteredItems.map((item) => (
              <ContentCard
                key={item.id}
                item={item}
                activePlatform={
                  activePlatform === "all" ? "instagram" : activePlatform
                }
                layout={viewMode}
              />
            ))}
          </div>
        )}
      </div>

      {/* UPLOAD MODAL */}
      <UploadModal
        open={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUpload={handleUpload}
      />
    </div>
  );
}
