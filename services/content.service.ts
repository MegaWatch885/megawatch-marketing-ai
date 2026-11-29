
import { supabase } from "@/lib/supabase/client";

export type ContentPlatform =
  | "instagram"
  | "facebook"
  | "pinterest"
  | "snapchat";

export type PublishingMode = "instant" | "schedule" | "ai";

export type ContentPriority =
  | "low"
  | "normal"
  | "high"
  | "urgent";

export interface CreateContentPayload {
  // Required upload details
  title: string;
  category?: string;
  category_details?: Record<string, string>;
  caption?: string;
  hashtags?: string[];
  tags?: string[];
  selected_platforms?: ContentPlatform[];
  publishing_mode?: PublishingMode;

  // Video and thumbnail
  storage_key?: string;
  thumbnail_url?: string | null;
  permalink?: string;

  // Content details
  content_language?: string;
  target_audience?: string;
  content_objective?: string;
  content_tone?: string;
  hook?: string;
  cta?: string;
  // Rating details
  rating_type?: string | null;
  rating_value?: number | null;
  rating_source?: string;
  ai_instructions?: string;

  // Publishing
  scheduled_for?: string | null;

  // Additional metadata
  campaign_name?: string;
  brand_info?: string;
  product_info?: string;
  location_region?: string;
  content_priority?: ContentPriority;
  expires_at?: string | null;
  reference_url?: string;
  inspiration_url?: string;
}

const ALLOWED_PLATFORMS: ContentPlatform[] = [
  "instagram",
  "facebook",
  "pinterest",
  "snapchat",
];

function cleanText(value?: string | null) {
  return value?.trim() || null;
}

function cleanArray(values?: string[]) {
  return (values || [])
    .map((value) => value.trim())
    .filter(Boolean);
}

export async function getContent() {
  const { data, error } = await supabase
    .from("content")
    .select(`
      *,
      content_ai(
        id,
        category,
        tone,
        topic,
        audience_cues,
        hashtags,
        platform_fit,
        confidence
      )
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data;
}

export async function getContentById(id: string) {
  const { data, error } = await supabase
    .from("content")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;

  return data;
}

export async function createContent(
  payload: CreateContentPayload
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before uploading content.");
  }


  // Required field validation
  const title = payload.title.trim();

  const category = cleanText(payload.category);
  const caption = cleanText(payload.caption);
  const hashtags = cleanArray(payload.hashtags);
  const tags = cleanArray(payload.tags);
  const selectedPlatforms = [
    ...new Set(payload.selected_platforms || []),
  ];

  if (!title) {
    throw new Error("Please enter a content title.");
  }

  if (!category) {
    throw new Error("Please select a Reel category.");
  }

  if (!caption) {
    throw new Error("Please enter a Reel caption.");
  }

  if (hashtags.length === 0) {
    throw new Error("Please add at least one hashtag.");
  }

  if (tags.length === 0) {
    throw new Error("Please add at least one tag.");
  }

  if (selectedPlatforms.length === 0) {
    throw new Error("Please select at least one platform.");
  }

  const invalidPlatform = selectedPlatforms.find(
    (platform) => !ALLOWED_PLATFORMS.includes(platform)
  );

  if (invalidPlatform) {
    throw new Error(`Unsupported platform: ${invalidPlatform}`);
  }

  const publishingMode = payload.publishing_mode;

  if (
    !publishingMode ||
    !["instant", "schedule", "ai"].includes(publishingMode)
  ) {
    throw new Error("Please select a publishing mode.");
  }

  let scheduledFor: string | null = null;

  if (publishingMode === "schedule") {
    if (!payload.scheduled_for) {
      throw new Error("Please select a schedule date and time.");
    }

    const scheduleDate = new Date(payload.scheduled_for);

    if (Number.isNaN(scheduleDate.getTime())) {
      throw new Error("Please select a valid schedule date and time.");
    }

    if (scheduleDate.getTime() <= Date.now()) {
      throw new Error("Scheduled date and time must be in the future.");
    }

    scheduledFor = scheduleDate.toISOString();
  }

  let expiresAt: string | null = null;

  if (payload.expires_at) {
    const expiryDate = new Date(payload.expires_at);

    if (Number.isNaN(expiryDate.getTime())) {
      throw new Error("Please select a valid expiry date.");
    }

    expiresAt = expiryDate.toISOString();
  }

  const contentData = {
    title,
    category,
    caption,
    hashtags,
    tags,
    selected_platforms: selectedPlatforms,
    publishing_mode: publishingMode,
    category_details: payload.category_details ?? {},

    storage_key: payload.storage_key ?? null,
    thumbnail_url: payload.thumbnail_url ?? null,
    permalink: payload.permalink ?? null,

    content_language: cleanText(payload.content_language),
    target_audience: cleanText(payload.target_audience),
    content_objective: cleanText(payload.content_objective),
    content_tone: cleanText(payload.content_tone),
    hook: cleanText(payload.hook),
    cta: cleanText(payload.cta),

    rating_type: cleanText(payload.rating_type),
    rating_value:
      typeof payload.rating_value === "number" &&
        Number.isFinite(payload.rating_value) &&
        payload.rating_value >= 0 &&
        payload.rating_value <= 10
        ? payload.rating_value
        : null,
    rating_source: cleanText(payload.rating_source),

    ai_instructions: cleanText(payload.ai_instructions),

    scheduled_for: scheduledFor,

    campaign_name: cleanText(payload.campaign_name),
    brand_info: cleanText(payload.brand_info),
    product_info: cleanText(payload.product_info),
    location_region: cleanText(payload.location_region),
    content_priority: payload.content_priority ?? "normal",
    expires_at: expiresAt,
    reference_url: cleanText(payload.reference_url),
    inspiration_url: cleanText(payload.inspiration_url),

    status: "uploaded",
    user_id: user.id,
  };

  const { data, error } = await supabase
    .from("content")
    .insert([contentData])
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function updateContentStatus(
  id: string,
  status: string
) {
  const { data, error } = await supabase
    .from("content")
    .update({ status })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function deleteContent(id: string) {
  const { error } = await supabase
    .from("content")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function scheduleContent(
  id: string,
  scheduledFor: string,
  platforms: string[] = ["instagram"]
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before scheduling content.");
  }

  if (
    platforms.length !== 1 ||
    platforms[0] !== "instagram"
  ) {
    throw new Error(
      "Only Instagram scheduling is currently available."
    );
  }

  const scheduledDate = new Date(scheduledFor);

  if (Number.isNaN(scheduledDate.getTime())) {
    throw new Error("Please select a valid schedule date and time.");
  }

  const { data, error } = await supabase.rpc(
    "schedule_instagram_content",
    {
      p_content_id: id,
      p_scheduled_for: scheduledDate.toISOString(),
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getScheduledContent() {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to view scheduled content.");
  }

  const { data, error } = await supabase
    .from("content")
    .select(`
      id,
      title,
      status,
      scheduled_for,
      content_publications (
        id,
        platform,
        status,
        scheduled_for
      )
    `)
    .eq("user_id", user.id)
    .not("scheduled_for", "is", null)
    .order("scheduled_for", {
      ascending: true,
    });

  if (error) throw error;

  return (data || []).map((item) => ({
    ...item,
    platforms: (item.content_publications || [])
      .filter((publication) =>
        ["scheduled", "processing", "failed"].includes(
          publication.status
        )
      )
      .map((publication) => ({
        platform: publication.platform,
        status: publication.status,
        scheduled_for: publication.scheduled_for,
      })),
  }));
}

export async function rescheduleContent(
  id: string,
  scheduledFor: string
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before rescheduling content.");
  }

  const selectedDate = new Date(scheduledFor);

  if (Number.isNaN(selectedDate.getTime())) {
    throw new Error("Please select a valid date and time.");
  }

  const { data, error } = await supabase.rpc(
    "reschedule_instagram_content",
    {
      p_content_id: id,
      p_scheduled_for: selectedDate.toISOString(),
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function publishContent(id: string) {
  const { data, error } = await supabase
    .from("content")
    .update({
      status: "published",
      published_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function retryFailedPublication(
  contentId: string,
  platform: string
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before retrying a publication.");
  }

  // Only Instagram has an existing publishing worker.
  if (platform !== "instagram") {
    throw new Error(
      "Retry is not available for this platform yet."
    );
  }

  const { data: content, error: contentError } = await supabase
    .from("content")
    .select(
      "id, status, scheduled_for, instagram_media_id, publishing_started_at"
    )
    .eq("id", contentId)
    .eq("user_id", user.id)
    .single();

  if (contentError) throw contentError;

  if (content.status === "published" || content.instagram_media_id) {
    throw new Error(
      "This Reel may already be published. Verify Instagram before retrying."
    );
  }

  if (content.publishing_started_at) {
    throw new Error(
      "A publishing attempt may still be running. Please verify its status first."
    );
  }

  const { data: job, error: jobError } = await supabase
    .from("content_publications")
    .select("id, status")
    .eq("content_id", contentId)
    .eq("user_id", user.id)
    .eq("platform", "instagram")
    .maybeSingle();

  if (jobError) throw jobError;

  if (!job) {
    throw new Error("Instagram publication job not found.");
  }

  if (job.status !== "failed") {
    throw new Error("Only failed Instagram jobs can be retried.");
  }

  throw new Error(
    "Retry is temporarily disabled until the Instagram scheduler and publication job are safely synchronized."
  );
}
