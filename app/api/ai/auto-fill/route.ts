
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  generateContentAutoFill,
  type ContentAutoFillInput,
} from "@/services/ai/content-auto-fill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          error: "Please log in to use AI Auto-Fill.",
        },
        { status: 401 }
      );
    }

    const body: unknown = await request.json().catch(() => null);

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request body.",
        },
        { status: 400 }
      );
    }

    const input = body as ContentAutoFillInput;

    if (
      typeof input.category !== "string" ||
      !input.category.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select a content category.",
        },
        { status: 400 }
      );
    }

    if (
      input.title !== undefined &&
      typeof input.title !== "string"
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid title." },
        { status: 400 }
      );
    }

    if (
      input.ratingValue !== undefined &&
      input.ratingValue !== null &&
      (
        typeof input.ratingValue !== "number" ||
        !Number.isFinite(input.ratingValue) ||
        input.ratingValue < 0 ||
        input.ratingValue > 10
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Rating must be a number between 0 and 10.",
        },
        { status: 400 }
      );
    }

    if (
      input.ratingSource !== undefined &&
      typeof input.ratingSource !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid rating source.",
        },
        { status: 400 }
      );
    }

    const result = await generateContentAutoFill(input);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("AI Auto-Fill error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "AI generation failed.";

    const isUnavailable =
      message.includes("fetch failed") ||
      message.includes("ECONNREFUSED") ||
      message.includes("timed out") ||
      message.includes("429") ||
      message.includes("503") ||
      message.includes("502");

    return NextResponse.json(
      {
        success: false,
        error: isUnavailable
          ? "AI providers are currently unavailable. Please try again."
          : message,
      },
      { status: isUnavailable ? 503 : 500 }
    );
  }
}
