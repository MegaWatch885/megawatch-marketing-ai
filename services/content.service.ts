import { supabase } from "@/lib/supabase/client";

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



export async function getContentById(
  id: string
) {
  const { data, error } =
    await supabase
      .from("content")
      .select("*")
      .eq("id", id)
      .single();

  if (error) throw error;

  return data;
}



export async function createContent(payload: {
  title: string;
  storage_key?: string;
  permalink?: string;
}) {
  // Get the currently authenticated user.
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before uploading content.");
  }

  const { data, error } = await supabase
    .from("content")
    .insert([
      {
        title: payload.title,
        storage_key: payload.storage_key,
        permalink: payload.permalink ?? null,
        status: "uploaded",
        user_id: user.id,
      },
    ])
    .select()
    .single();

  if (error) throw error;

  return data;
}


export async function updateContentStatus(
  id: string,
  status: string
) {
  const { data, error } =
    await supabase
      .from("content")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

  if (error) throw error;

  return data;
}

export async function deleteContent(
  id: string
) {
  const { error } =
    await supabase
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
      .filter(
        (publication) =>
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
