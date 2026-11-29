
"use client";

import { useEffect, useState } from "react";
import { getCategoryConfig, getCategoryRatingConfig } from "@/lib/ai/category-fields";
import Button from "@/components/ui/button";
import {
  CreateContentPayload,
  ContentPlatform,
} from "@/services/content.service";
import {
  Sparkles,
  Upload,
  X,
  Video,
  CalendarDays,
} from "lucide-react";

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onUpload: (
    payload: CreateContentPayload,
    file: File,
    thumbnailFile?: File
  ) => Promise<void>;
}

const platformOptions: {
  id: ContentPlatform;
  label: string;
  available: boolean;
}[] = [
    { id: "instagram", label: "Instagram", available: true },
    { id: "facebook", label: "Facebook", available: true },
    { id: "pinterest", label: "Pinterest", available: false },
    { id: "snapchat", label: "Snapchat", available: false },
  ];

const fieldClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700";

export default function UploadModal({
  open,
  onClose,
  onUpload,
}: UploadModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [categoryDetails, setCategoryDetails] = useState<
    Record<string, Record<string, string>>
  >({});
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [tags, setTags] = useState("");
  const [ratingValue, setRatingValue] = useState("");
  const [ratingSource, setRatingSource] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [autoThumbnail, setAutoThumbnail] = useState<string | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!thumbnailFile) {
      setThumbnailPreview(null);
      return;
    }

    const previewUrl = URL.createObjectURL(thumbnailFile);
    setThumbnailPreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [thumbnailFile]);

  const [selectedPlatforms, setSelectedPlatforms] =
    useState<ContentPlatform[]>(["instagram"]);

  const [publishingMode, setPublishingMode] =
    useState<"instant" | "schedule" | "ai">("instant");

  const [scheduledFor, setScheduledFor] = useState("");

  const [language, setLanguage] = useState("English");
  const [hook, setHook] = useState("");
  const [cta, setCta] = useState("");
  const [audience, setAudience] = useState("");
  const [objective, setObjective] = useState("");
  const [tone, setTone] = useState("");
  const [aiInstructions, setAiInstructions] = useState("");

  const [campaignName, setCampaignName] = useState("");
  const [brandInfo, setBrandInfo] = useState("");
  const [productInfo, setProductInfo] = useState("");
  const [locationRegion, setLocationRegion] = useState("");
  const [priority, setPriority] =
    useState<"low" | "normal" | "high" | "urgent">("normal");
  const [expiresAt, setExpiresAt] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [inspirationUrl, setInspirationUrl] = useState("");

  const [loading, setLoading] = useState(false);
  const [autoFillLoading, setAutoFillLoading] = useState(false);
  const [autoFillMessage, setAutoFillMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);



  if (!open) return null;

  const categoryConfig = getCategoryConfig(category);
  const ratingConfig = getCategoryRatingConfig(category);

  const currentCategoryDetails = category
    ? categoryDetails[category] ?? {}
    : {};

  function updateCategoryDetail(key: string, value: string) {
    if (!category) return;

    setCategoryDetails((current) => ({
      ...current,
      [category]: {
        ...(current[category] ?? {}),
        [key]: value,
      },
    }));
  }

  async function handleAIAutoFill() {
    if (!category) {
      setError("Please select a content category first.");
      return;
    }

    if (autoFillLoading || loading) return;

    const requestedCategory = category;

    setError(null);
    setAutoFillMessage(null);
    setAutoFillLoading(true);

    try {
      const response = await fetch("/api/ai/auto-fill", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          category: requestedCategory,
          title,
          categoryDetails: categoryDetails[requestedCategory] ?? {},
          caption,
          hashtags,
          tags, // Add this
          ratingValue: ratingValue.trim()
            ? Number(ratingValue)
            : null,
          ratingSource,
          language,
          hook,
          cta,
          audience,
          objective,
          tone,
          aiInstructions,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.error || "AI generation failed.");
      }

      const generated = result.data;

      console.log("AI Rating Debug:", {
        category: requestedCategory,
        ratingType: generated.ratingType,
        ratingValue: generated.ratingValue,
        ratingSource: generated.ratingSource,
        fullResponse: generated,
      });

      // Preserve manually entered title.
      if (typeof generated.title === "string") {
        setTitle((current) =>
          current.trim() ? current : generated.title
        );
      }

      // Merge category fields without overwriting user input.
      setCategoryDetails((current) => {
        const existing = current[requestedCategory] ?? {};
        const generatedDetails = generated.categoryDetails ?? {};

        const merged = { ...existing };

        for (const [key, value] of Object.entries(generatedDetails)) {
          if (
            typeof value === "string" &&
            value.trim() &&
            !existing[key]?.trim()
          ) {
            merged[key] = value;
          }
        }

        return {
          ...current,
          [requestedCategory]: merged,
        };
      });

      // Fill only empty fields.
      if (typeof generated.caption === "string") {
        setCaption((current) =>
          current.trim() ? current : generated.caption
        );
      }

      if (typeof generated.hashtags === "string") {
        setHashtags((current) =>
          current.trim() ? current : generated.hashtags
        );
      }

      if (typeof generated.tags === "string") {
        setTags((current) =>
          current.trim() ? current : generated.tags
        );
      }

      if (typeof generated.hook === "string") {
        setHook((current) =>
          current.trim() ? current : generated.hook
        );
      }

      if (typeof generated.cta === "string") {
        setCta((current) =>
          current.trim() ? current : generated.cta
        );
      }

      if (typeof generated.audience === "string") {
        setAudience((current) =>
          current.trim() ? current : generated.audience
        );
      }

      if (typeof generated.objective === "string") {
        setObjective((current) =>
          current.trim() ? current : generated.objective
        );
      }

      if (typeof generated.tone === "string") {
        setTone((current) =>
          current.trim() ? current : generated.tone
        );
      }

      if (
        typeof generated.ratingValue === "number" &&
        Number.isFinite(generated.ratingValue) &&
        generated.ratingValue >= 0 &&
        generated.ratingValue <= 10
      ) {
        setRatingValue((current) =>
          current.trim() ? current : String(generated.ratingValue)
        );
      }

      if (typeof generated.ratingSource === "string") {
        setRatingSource((current) =>
          current.trim() ? current : generated.ratingSource
        );
      }

      setAutoFillMessage(
        "AI content generated. Review and edit the suggestions before saving."
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not generate AI content."
      );
    } finally {
      setAutoFillLoading(false);
    }
  }

  function togglePlatform(platform: ContentPlatform) {
    setSelectedPlatforms((current) =>
      current.includes(platform)
        ? current.filter((item) => item !== platform)
        : [...current, platform]
    );
  }

  function resetForm() {
    setTitle("");
    setCategory("");
    setCategoryDetails({});
    setAutoThumbnail(null);
    setThumbnailPreview(null);
    setCaption("");
    setHashtags("");
    setTags("");
    setRatingValue("");
    setRatingSource("");
    setFile(null);
    setThumbnailFile(null);
    setSelectedPlatforms(["instagram"]);
    setPublishingMode("instant");
    setScheduledFor("");
    setLanguage("English");
    setHook("");
    setCta("");
    setAudience("");
    setObjective("");
    setTone("");
    setAiInstructions("");
    setCampaignName("");
    setBrandInfo("");
    setProductInfo("");
    setLocationRegion("");
    setPriority("normal");
    setExpiresAt("");
    setReferenceUrl("");
    setInspirationUrl("");
    setError(null);
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0] || null;

    setError(null);

    if (!selectedFile) {
      setFile(null);
      setAutoThumbnail(null);
      return;
    }

    if (!selectedFile.type.startsWith("video/")) {
      setFile(null);
      setAutoThumbnail(null);
      setError("Please select a valid video file.");
      event.target.value = "";
      return;
    }

    // Set selected video immediately
    setFile(selectedFile);

    // Clear previous thumbnail
    setAutoThumbnail(null);

    if (!title.trim()) {
      setTitle(selectedFile.name.replace(/\.[^/.]+$/, ""));
    }

    try {
      const preview = await generateVideoThumbnail(selectedFile);
      setAutoThumbnail(preview);
    } catch (error) {
      console.error("Auto thumbnail generation failed:", error);
      setAutoThumbnail(null);
    }
  }

  function handleThumbnailChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0] || null;
    setError(null);

    if (!selectedFile) {
      setThumbnailFile(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setThumbnailFile(null);
      setError("Please select a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setThumbnailFile(null);
      setError("Thumbnail size must be less than 10 MB.");
      event.target.value = "";
      return;
    }

    setThumbnailFile(selectedFile);
  }

  async function generateVideoThumbnail(videoFile: File) {
    return new Promise<string>((resolve, reject) => {
      const video = document.createElement("video");
      const videoUrl = URL.createObjectURL(videoFile);

      video.preload = "metadata";
      video.muted = true;
      video.playsInline = true;
      video.src = videoUrl;

      video.onloadeddata = () => {
        video.currentTime = 0.1;
      };

      video.onseeked = () => {
        try {
          const canvas = document.createElement("canvas");

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          const context = canvas.getContext("2d");

          if (!context) {
            throw new Error("Could not generate thumbnail.");
          }

          context.drawImage(video, 0, 0, canvas.width, canvas.height);

          const thumbnail = canvas.toDataURL("image/jpeg", 0.85);

          URL.revokeObjectURL(videoUrl);
          resolve(thumbnail);
        } catch (error) {
          URL.revokeObjectURL(videoUrl);
          reject(error);
        }
      };

      video.onerror = () => {
        URL.revokeObjectURL(videoUrl);
        reject(new Error("Could not read video for thumbnail generation."));
      };
    });
  }

  async function handleSubmit() {
    if (loading) return;

    if (!file) {
      setError("Please select a video file.");
      return;
    }

    if (!title.trim()) {
      setError("Please enter a video title.");
      return;
    }

    if (!category) {
      setError("Please select a Reel type.");
      return;
    }

    const requiredCategoryField = categoryConfig?.fields.find(
      (field) =>
        field.required &&
        !currentCategoryDetails[field.key]?.trim()
    );

    if (requiredCategoryField) {
      setError(
        `Please enter ${requiredCategoryField.label}.`
      );
      return;
    }

    if (!caption.trim()) {
      setError("Please enter a Reel caption.");
      return;
    }

    if (!hashtags.trim()) {
      setError("Please add at least one hashtag.");
      return;
    }

    if (!tags.trim()) {
      setError("Please add at least one tag.");
      return;
    }

    if (selectedPlatforms.length === 0) {
      setError("Please select at least one platform.");
      return;
    }

    if (publishingMode === "schedule" && !scheduledFor) {
      setError("Please select a schedule date and time.");
      return;
    }

    try {
      setError(null);
      setLoading(true);

      const payload: CreateContentPayload = {
        title: title.trim(),
        category,
        category_details: currentCategoryDetails,

        rating_type: ratingConfig?.type ?? null,
        rating_value: ratingValue.trim()
          ? Number(ratingValue)
          : null,
        rating_source: ratingSource.trim(),

        caption: caption.trim(),
        hashtags: hashtags
          .split(/[,\n]/)
          .map((tag) => tag.trim())
          .filter(Boolean)
          .map((tag) => tag.startsWith("#") ? tag : `#${tag}`),
        tags: tags
          .split(/[,\n]/)
          .map((tag) => tag.trim())
          .filter(Boolean),

        selected_platforms: selectedPlatforms,
        publishing_mode: publishingMode,
        scheduled_for:
          publishingMode === "schedule" ? scheduledFor : null,

        content_language: language || undefined,
        hook: hook.trim() || undefined,
        cta: cta.trim() || undefined,
        target_audience: audience.trim() || undefined,
        content_objective: objective || undefined,
        content_tone: tone || undefined,
        ai_instructions: aiInstructions.trim() || undefined,

        campaign_name: campaignName.trim() || undefined,
        brand_info: brandInfo.trim() || undefined,
        product_info: productInfo.trim() || undefined,
        location_region: locationRegion.trim() || undefined,
        content_priority: priority,
        expires_at: expiresAt || null,
        reference_url: referenceUrl.trim() || undefined,
        inspiration_url: inspirationUrl.trim() || undefined,
      };

      await onUpload(payload, file, thumbnailFile || undefined);
      resetForm();
      onClose();
    } catch (uploadError) {
      console.error("Upload modal error:", uploadError);
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Upload failed. Please check the details and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    if (loading) return;
    resetForm();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5">
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <div className="mb-1 flex items-center gap-2 text-indigo-600">
              <Video size={17} />
              <span className="text-xs font-bold uppercase tracking-wider">
                Content Studio
              </span>
            </div>
            <h2
              id="upload-modal-title"
              className="text-xl font-bold text-slate-900"
            >
              Upload New Reel
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add your video details and publishing preferences.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close upload modal"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        {/* Form body */}
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-7">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Video */}
          <section>
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              01. Video & Basic Details
            </h3>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="reel-file" className={labelClass}>
                  Video File <span className="text-red-500">*</span>
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40">
                  <Upload className="mb-2 text-slate-400" size={25} />
                  <span className="text-sm font-semibold text-slate-700">
                    {file ? file.name : "Choose a video to upload"}
                  </span>
                  <span className="mt-1 text-xs text-slate-400">
                    Video files only
                  </span>
                  <input
                    id="reel-file"
                    type="file"
                    accept="video/*"
                    disabled={loading}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {file && (
                  <p className="mt-2 text-xs text-slate-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reel-title" className={labelClass}>
                  Video Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="reel-title"
                  className={fieldClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter a clear title"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="reel-category" className={labelClass}>
                  Reel Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="reel-category"
                  className={fieldClass}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Select reel type</option>
                  <option value="movie_clips">Movie Clips</option>
                  <option value="game_clips">Game Clips</option>
                  <option value="marketing">Marketing</option>
                  <option value="discoveries">Discoveries</option>
                  <option value="products">Products</option>
                  <option value="education">Education</option>
                  <option value="entertainment">Entertainment</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            {/* Category-specific dynamic fields */}
            {categoryConfig && (
              <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:p-5">
                <div className="mb-4 flex items-start gap-3">
                  <div className="rounded-xl bg-indigo-100 p-2 text-indigo-600">
                    <Sparkles size={18} />
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {categoryConfig.label} Details
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {categoryConfig.description}. Add relevant information to
                      help AI generate more accurate content.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {categoryConfig.fields.map((field) => (
                    <div
                      key={`${category}-${field.key}`}
                      className={
                        field.type === "textarea" ? "md:col-span-2" : ""
                      }
                    >
                      <label
                        htmlFor={`category-field-${field.key}`}
                        className={labelClass}
                      >
                        {field.label}
                        {field.required && (
                          <span className="ml-1 text-red-500">*</span>
                        )}
                      </label>

                      {field.type === "textarea" ? (
                        <textarea
                          id={`category-field-${field.key}`}
                          rows={3}
                          className={fieldClass}
                          value={currentCategoryDetails[field.key] ?? ""}
                          onChange={(e) =>
                            updateCategoryDetail(field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          disabled={loading}
                          required={field.required}
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={`category-field-${field.key}`}
                          className={fieldClass}
                          value={currentCategoryDetails[field.key] ?? ""}
                          onChange={(e) =>
                            updateCategoryDetail(field.key, e.target.value)
                          }
                          disabled={loading}
                          required={field.required}
                        >
                          <option value="">Select {field.label}</option>

                          {field.options?.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`category-field-${field.key}`}
                          type={field.type}
                          className={fieldClass}
                          value={currentCategoryDetails[field.key] ?? ""}
                          onChange={(e) =>
                            updateCategoryDetail(field.key, e.target.value)
                          }
                          placeholder={field.placeholder}
                          disabled={loading}
                          required={field.required}
                        />
                      )}

                      {field.helpText && (
                        <p className="mt-1 text-xs text-slate-400">
                          {field.helpText}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}



            <div className="md:col-span-2">
              <label htmlFor="thumbnail-file" className={labelClass}>
                Custom Thumbnail
                <span className="ml-2 text-xs font-normal text-slate-400">
                  Optional
                </span>
              </label>

              <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
                {/* Thumbnail preview */}
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {thumbnailPreview || autoThumbnail ? (
                    <img
                      src={thumbnailPreview || autoThumbnail || ""}
                      alt="Reel thumbnail preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="text-center text-slate-400">
                      <Video size={28} className="mx-auto mb-2" />
                      <span className="text-xs">Thumbnail Preview</span>
                    </div>
                  )}
                </div>

                {/* File selection */}
                <div className="flex flex-col justify-center">
                  <label
                    htmlFor="thumbnail-file"
                    className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-4 text-sm font-semibold text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50/40 ${loading ? "pointer-events-none opacity-50" : ""
                      }`}
                  >
                    <Upload size={17} />
                    {thumbnailFile ? "Change Thumbnail" : "Choose Thumbnail"}
                  </label>

                  <input
                    id="thumbnail-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={loading}
                    onChange={handleThumbnailChange}
                    className="hidden"
                  />

                  {thumbnailFile && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-slate-500">
                        {thumbnailFile.name} (
                        {(thumbnailFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </p>

                      <button
                        type="button"
                        onClick={() => setThumbnailFile(null)}
                        disabled={loading}
                        className="shrink-0 text-xs font-semibold text-red-500 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <p className="mt-2 text-xs text-slate-400">
                    JPG, PNG or WebP. Maximum size 10 MB.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Caption and tags */}
          <section className="border-t border-slate-100 pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                02. Caption & Discovery
              </h3>

              <button
                type="button"
                onClick={handleAIAutoFill}
                disabled={!category || autoFillLoading || loading}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles size={14} className={autoFillLoading ? "animate-pulse" : ""} />
                {autoFillLoading ? "Generating..." : "Generate with AI"}
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="reel-caption" className={labelClass}>
                  Reel Caption <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="reel-caption"
                  rows={4}
                  className={fieldClass}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write the caption for your Reel..."
                  disabled={loading}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="reel-hashtags" className={labelClass}>
                    Hashtags <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="reel-hashtags"
                    rows={3}
                    className={fieldClass}
                    value={hashtags}
                    onChange={(e) => setHashtags(e.target.value)}
                    placeholder="#reels, #trending, #megawatch"
                    disabled={loading}
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Separate hashtags with commas or new lines.
                  </p>
                </div>

                <div>
                  <label htmlFor="reel-tags" className={labelClass}>
                    Tags <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="reel-tags"
                    rows={3}
                    className={fieldClass}
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="movie, action, review"
                    disabled={loading}
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Internal content tags, separated by commas.
                  </p>
                </div>
              </div>

              {ratingConfig && (
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/40 p-4 sm:p-5">
                  <div className="mb-4">
                    <h4 className="text-sm font-bold text-slate-900">
                      {ratingConfig.label}
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      {ratingConfig.description}
                    </p>
                    <p className="mt-1 text-xs text-amber-700">
                      {ratingConfig.sourceType === "internal"
                        ? "AI-generated internal assessment. Not a customer review score."
                        : "Enter only a verified external rating and its source."}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label htmlFor="content-rating" className={labelClass}>
                        Rating (0–10)
                      </label>
                      <input
                        id="content-rating"
                        type="number"
                        min="0"
                        max="10"
                        step="0.1"
                        className={fieldClass}
                        value={ratingValue}
                        onChange={(e) => setRatingValue(e.target.value)}
                        placeholder="e.g. 8.5"
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <label htmlFor="content-rating-source" className={labelClass}>
                        Rating Source / Notes
                      </label>
                      <input
                        id="content-rating-source"
                        type="text"
                        className={fieldClass}
                        value={ratingSource}
                        onChange={(e) => setRatingSource(e.target.value)}
                        placeholder={
                          ratingConfig.sourceType === "external"
                            ? "e.g. IMDb"
                            : "e.g. AI assessment (internal)"
                        }
                        disabled={loading}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* AI metadata */}
          <section className="border-t border-slate-100 pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  03. AI & Audience Details
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Add context to guide future AI recommendations.
                </p>
              </div>
            </div>

            {autoFillMessage && (
              <p className="mb-3 text-xs font-medium text-emerald-600">
                {autoFillMessage}
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="reel-language" className={labelClass}>
                  Content Language
                </label>
                <select
                  id="reel-language"
                  className={fieldClass}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  disabled={loading}
                >
                  <option>English</option>
                  <option>Hindi</option>
                  <option>Hinglish</option>
                  <option>Marathi</option>
                  <option>Spanish</option>
                  <option>Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="reel-audience" className={labelClass}>
                  Target Audience
                </label>
                <input
                  id="reel-audience"
                  className={fieldClass}
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  placeholder="e.g. Movie lovers, gamers"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="reel-objective" className={labelClass}>
                  Content Objective
                </label>
                <select
                  id="reel-objective"
                  className={fieldClass}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Select objective</option>
                  <option value="views">More Views</option>
                  <option value="engagement">Engagement</option>
                  <option value="followers">Grow Followers</option>
                  <option value="website_traffic">Website Traffic</option>
                  <option value="sales">Sales & Conversions</option>
                  <option value="brand_awareness">Brand Awareness</option>
                </select>
              </div>

              <div>
                <label htmlFor="reel-tone" className={labelClass}>
                  Content Tone
                </label>
                <select
                  id="reel-tone"
                  className={fieldClass}
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Select tone</option>
                  <option value="funny">Funny</option>
                  <option value="cinematic">Cinematic</option>
                  <option value="emotional">Emotional</option>
                  <option value="informative">Informative</option>
                  <option value="promotional">Promotional</option>
                  <option value="inspirational">Inspirational</option>
                </select>
              </div>

              <div>
                <label htmlFor="reel-hook" className={labelClass}>
                  Hook / Opening Line
                </label>
                <input
                  id="reel-hook"
                  className={fieldClass}
                  value={hook}
                  onChange={(e) => setHook(e.target.value)}
                  placeholder="First line to grab attention"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="reel-cta" className={labelClass}>
                  Call to Action (CTA)
                </label>
                <input
                  id="reel-cta"
                  className={fieldClass}
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  placeholder="e.g. Follow for more"
                  disabled={loading}
                />
              </div>

              <div className="md:col-span-2">
                <label htmlFor="ai-instructions" className={labelClass}>
                  Additional AI Instructions
                </label>
                <textarea
                  id="ai-instructions"
                  rows={2}
                  className={fieldClass}
                  value={aiInstructions}
                  onChange={(e) => setAiInstructions(e.target.value)}
                  placeholder="Tell AI what to focus on when analyzing this content..."
                  disabled={loading}
                />
              </div>
            </div>
          </section>

          {/* Platforms and publishing */}
          <section className="border-t border-slate-100 pt-6">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              04. Platforms & Publishing
            </h3>

            <div className="mb-5 grid grid-cols-2 gap-3">
              {platformOptions.map((platform) => {
                const checked = selectedPlatforms.includes(platform.id);

                return (
                  <label
                    key={platform.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-medium transition ${checked
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePlatform(platform.id)}
                      disabled={loading}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    {platform.label}
                    {!platform.available && (
                      <span className="ml-auto text-[10px] text-slate-400">
                        Setup pending
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <label className={labelClass}>
              Publishing Mode
            </label>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                {
                  id: "instant",
                  title: "Instant",
                  description: "Publish as soon as supported",
                },
                {
                  id: "schedule",
                  title: "Schedule",
                  description: "Choose date and time",
                },
                {
                  id: "ai",
                  title: "AI Best Time",
                  description: "AI selects a suitable time",
                },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() =>
                    setPublishingMode(
                      mode.id as "instant" | "schedule" | "ai"
                    )
                  }
                  disabled={loading}
                  className={`rounded-xl border p-3 text-left transition ${publishingMode === mode.id
                    ? "border-indigo-300 bg-indigo-50 ring-2 ring-indigo-100"
                    : "border-slate-200 hover:border-slate-300"
                    }`}
                >
                  <span className="block text-sm font-bold text-slate-800">
                    {mode.title}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {mode.description}
                  </span>
                </button>
              ))}
            </div>

            {publishingMode === "schedule" && (
              <div className="mt-4">
                <label htmlFor="scheduled-for" className={labelClass}>
                  Schedule Date & Time <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <CalendarDays
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="scheduled-for"
                    type="datetime-local"
                    className={`${fieldClass} pl-10`}
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                      .toISOString()
                      .slice(0, 16)}
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            {publishingMode === "ai" && (
              <p className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-700">
                AI-based timing is saved as your preference. Automatic
                time selection will be enabled after the scheduling
                recommendation service is connected.
              </p>
            )}
          </section>

          {/* Additional metadata */}
          <section className="border-t border-slate-100 pt-6">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              05. Campaign & Additional Information
            </h3>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="campaign-name" className={labelClass}>
                  Campaign Name
                </label>
                <input
                  id="campaign-name"
                  className={fieldClass}
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="Campaign name"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="content-priority" className={labelClass}>
                  Content Priority
                </label>
                <select
                  id="content-priority"
                  className={fieldClass}
                  value={priority}
                  onChange={(e) =>
                    setPriority(
                      e.target.value as "low" | "normal" | "high" | "urgent"
                    )
                  }
                  disabled={loading}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label htmlFor="brand-info" className={labelClass}>
                  Brand Information
                </label>
                <input
                  id="brand-info"
                  className={fieldClass}
                  value={brandInfo}
                  onChange={(e) => setBrandInfo(e.target.value)}
                  placeholder="Brand name or details"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="product-info" className={labelClass}>
                  Product Information
                </label>
                <input
                  id="product-info"
                  className={fieldClass}
                  value={productInfo}
                  onChange={(e) => setProductInfo(e.target.value)}
                  placeholder="Product or service details"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="location-region" className={labelClass}>
                  Location / Region
                </label>
                <input
                  id="location-region"
                  className={fieldClass}
                  value={locationRegion}
                  onChange={(e) => setLocationRegion(e.target.value)}
                  placeholder="Target region"
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="expires-at" className={labelClass}>
                  Expiry Date
                </label>
                <input
                  id="expires-at"
                  type="date"
                  className={fieldClass}
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="reference-url" className={labelClass}>
                  Reference URL
                </label>
                <input
                  id="reference-url"
                  type="url"
                  className={fieldClass}
                  value={referenceUrl}
                  onChange={(e) => setReferenceUrl(e.target.value)}
                  placeholder="https://..."
                  disabled={loading}
                />
              </div>

              <div>
                <label htmlFor="inspiration-url" className={labelClass}>
                  Competitor / Inspiration URL
                </label>
                <input
                  id="inspiration-url"
                  type="url"
                  className={fieldClass}
                  value={inspirationUrl}
                  onChange={(e) => setInspirationUrl(e.target.value)}
                  placeholder="https://..."
                  disabled={loading}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="text-xs text-slate-500">
            <span className="text-red-500">*</span> Required fields
          </p>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </Button>

            <Button
              type="button"
              onClick={handleSubmit}
              loading={loading}
              disabled={!file}
            >
              <Upload size={16} />
              Save Content
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
