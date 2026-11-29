
import { supabase } from "@/lib/supabase/client";

function createUniqueFileName(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "file";
  const safeName = file.name
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .slice(0, 60);

  return `${Date.now()}-${crypto.randomUUID()}-${safeName}.${extension}`;
}

export async function uploadVideo(file: File) {
  if (!file.type.startsWith("video/")) {
    throw new Error("Please select a valid video file.");
  }

  const fileName = createUniqueFileName(file);

  const { data, error } = await supabase.storage
    .from("content-media")
    .upload(fileName, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;

  return {
    fileName,
    path: data.path,
  };
}

export async function uploadThumbnail(file: File) {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      "Thumbnail must be a JPG, PNG, or WebP image."
    );
  }

  const fileName = createUniqueFileName(file);

  const { data, error } = await supabase.storage
    .from("content-media")
    .upload(fileName, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;

  return {
    fileName,
    path: data.path,
  };
}

export async function deleteVideo(storageKey: string) {
  const { error } = await supabase.storage
    .from("content-media")
    .remove([storageKey]);

  if (error) throw error;
}

export async function deleteThumbnail(storageKey: string) {
  const { error } = await supabase.storage
    .from("content-media")
    .remove([storageKey]);

  if (error) throw error;
}

export async function getVideoUrl(storageKey: string) {
  const { data, error } = await supabase.storage
    .from("content-media")
    .createSignedUrl(storageKey, 60 * 60);

  if (error) throw error;

  return data.signedUrl;
}

export async function getThumbnailUrl(storageKey: string) {
  const { data, error } = await supabase.storage
    .from("content-media")
    .createSignedUrl(storageKey, 60 * 60);

  if (error) throw error;

  return data.signedUrl;
}
