
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  supabaseAdmin: {
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: mocks.supabaseAdmin,
}));

import { publishScheduledReel } from "../lib/instagram/publish-scheduled-reel";

const testItem = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: "22222222-2222-4222-8222-222222222222",
  title: "Integration Test Reel",
  description: "Test description",
  storage_key: "test-video.mp4",
  instagram_container_id: null,
};

let updates: Array<{ table: string; values: any }> = [];
let containerSaveFails = false;
let publishRequestFails = false;

function makeQuery(table: string) {
  let updateValues: any = null;

  const query: any = {
    select: vi.fn(() => query),

    update: vi.fn((values) => {
      updateValues = values;
      updates.push({ table, values });
      return query;
    }),

    eq: vi.fn(() => query),

    maybeSingle: vi.fn(async () => {
      if (table === "instagram_connections") {
        return {
          data: {
            instagram_user_id: "test-instagram-user",
            access_token: "mock-access-token",
            token_expires_at: null,
          },
          error: null,
        };
      }

      if (table === "content_ai") {
        return {
          data: {
            caption_1: "Test caption",
            hashtags: "#test",
            cta: "Follow us",
          },
          error: null,
        };
      }

      return {
        data: { id: testItem.id },
        error: null,
      };
    }),

    then: (resolve: any, reject: any) => {
      let result: { error: { message: string } | null } = {
        error: null,
      };

      if (
        table === "content" &&
        updateValues?.instagram_container_id &&
        containerSaveFails
      ) {
        result = {
          error: { message: "Mock container save failure" },
        };
      }

      return Promise.resolve(result).then(resolve, reject);
    },
  };

  return query;
}

function mockResponse(body: Record<string, unknown>) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  };
}

describe("publishScheduledReel mocked integration tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    updates = [];
    containerSaveFails = false;
    publishRequestFails = false;

    mocks.supabaseAdmin.from.mockImplementation((table: string) =>
      makeQuery(table)
    );

    mocks.supabaseAdmin.storage.from.mockReturnValue({
      createSignedUrl: vi.fn(async () => ({
        data: {
          signedUrl: "https://example.test/mock-video.mp4",
        },
        error: null,
      })),
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const requestUrl = String(url);
        const method = init?.method || "GET";

        if (
          requestUrl.includes("/media_publish") &&
          publishRequestFails
        ) {
          throw new Error("Mock network timeout");
        }

        if (
          requestUrl.includes("/media_publish") &&
          method === "POST"
        ) {
          return mockResponse({ id: "mock-media-123" });
        }

        if (
          requestUrl.endsWith("/media") &&
          method === "POST"
        ) {
          return mockResponse({ id: "mock-container-123" });
        }

        if (requestUrl.includes("status_code")) {
          return mockResponse({ status_code: "FINISHED" });
        }

        if (requestUrl.includes("fields=id,permalink")) {
          return mockResponse({
            id: "mock-media-123",
            permalink: "https://www.instagram.com/reel/mock123/",
          });
        }

        throw new Error(`Unexpected mocked fetch: ${requestUrl}`);
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("publishes successfully and synchronizes the publication", async () => {
    const result = await publishScheduledReel(testItem);

    expect(result.success).toBe(true);
    expect(result.mediaId).toBe("mock-media-123");
    expect(result.retrySafe).toBe(false);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content" &&
          entry.values.status === "published" &&
          entry.values.instagram_media_id === "mock-media-123"
      )
    ).toBe(true);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "published" &&
          entry.values.retry_safe === false
      )
    ).toBe(true);
  });

  it("marks a pre-publish failure as safely retryable", async () => {
    const result = await publishScheduledReel({
      ...testItem,
      storage_key: null,
    });

    expect(result.success).toBe(false);
    expect(result.retrySafe).toBe(true);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content" &&
          entry.values.status === "draft"
      )
    ).toBe(true);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "failed" &&
          entry.values.retry_safe === true &&
          entry.values.manual_review_required === false
      )
    ).toBe(true);

    expect(fetch).not.toHaveBeenCalled();
  });

  it("requires manual review after an ambiguous publish request", async () => {
    publishRequestFails = true;

    const result = await publishScheduledReel(testItem);

    expect(result.success).toBe(false);
    expect(result.ambiguous).toBe(true);
    expect(result.retrySafe).toBe(false);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "processing" &&
          entry.values.retry_safe === false &&
          entry.values.manual_review_required === true
      )
    ).toBe(true);
  });

  it("requires manual review when the created container ID cannot be saved", async () => {
    containerSaveFails = true;

    const result = await publishScheduledReel(testItem);

    expect(result.success).toBe(false);
    expect(result.ambiguous).toBe(true);
    expect(result.retrySafe).toBe(false);

    expect(
      updates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.manual_review_required === true &&
          entry.values.retry_safe === false
      )
    ).toBe(true);

    const fetchCalls = vi.mocked(fetch).mock.calls;

    expect(
      fetchCalls.some(([url]) =>
        String(url).includes("/media_publish")
      )
    ).toBe(false);
  });
});
