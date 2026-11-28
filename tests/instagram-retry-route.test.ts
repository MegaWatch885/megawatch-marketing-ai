
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  supabaseAdmin: {
    from: vi.fn(),
  },
  publishScheduledReel: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: mocks.supabaseAdmin,
}));

vi.mock("@/lib/instagram/publish-scheduled-reel", () => ({
  publishScheduledReel: mocks.publishScheduledReel,
}));

import { POST } from "../app/api/instagram/retry/route";

const contentId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";

let authenticated = true;
let claimGranted = true;
let adminUpdates: Array<{ table: string; values: any }> = [];

const testContent = {
  id: contentId,
  user_id: userId,
  title: "Mock Test Reel",
  description: "Test description",
  storage_key: "mock-video.mp4",
  instagram_container_id: null,
};

function makeRequest(body?: unknown) {
  return new NextRequest(
    "http://localhost:3000/api/instagram/retry",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body ?? {}),
    }
  );
}

function makeAdminQuery(table: string) {
  let updateValues: any = null;

  const query: any = {
    select: vi.fn(() => query),

    update: vi.fn((values) => {
      updateValues = values;
      adminUpdates.push({ table, values });
      return query;
    }),

    eq: vi.fn(() => query),

    maybeSingle: vi.fn(async () => ({
      data: testContent,
      error: null,
    })),

    then: (resolve: any, reject: any) => {
      return Promise.resolve({ error: null }).then(resolve, reject);
    },
  };

  return query;
}

describe("Instagram manual retry API route", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    authenticated = true;
    claimGranted = true;
    adminUpdates = [];

    mocks.createClient.mockImplementation(async () => ({
      auth: {
        getUser: vi.fn(async () => ({
          data: {
            user: authenticated ? { id: userId } : null,
          },
          error: authenticated
            ? null
            : { message: "Not authenticated" },
        })),
      },

      rpc: vi.fn(async () => ({
        data: claimGranted,
        error: null,
      })),
    }));

    mocks.supabaseAdmin.from.mockImplementation((table: string) =>
      makeAdminQuery(table)
    );

    mocks.publishScheduledReel.mockResolvedValue({
      success: true,
      mediaId: "mock-media-123",
      permalink: "https://www.instagram.com/reel/mock123/",
      retrySafe: false,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when the user is unauthenticated", async () => {
    authenticated = false;

    const response = await POST(makeRequest({ contentId }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(mocks.publishScheduledReel).not.toHaveBeenCalled();
  });

  it("returns 400 when the content ID is invalid", async () => {
    const response = await POST(
      makeRequest({ contentId: "invalid-id" })
    );

    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(mocks.publishScheduledReel).not.toHaveBeenCalled();
  });

  it("returns 409 when the atomic retry claim is rejected", async () => {
    claimGranted = false;

    const response = await POST(makeRequest({ contentId }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.success).toBe(false);
    expect(mocks.publishScheduledReel).not.toHaveBeenCalled();
    expect(mocks.supabaseAdmin.from).not.toHaveBeenCalled();
  });

  it("returns 422 when publisher confirms a safe failure", async () => {
    mocks.publishScheduledReel.mockResolvedValue({
      success: false,
      retrySafe: true,
      error: "Mock pre-publish failure",
    });

    const response = await POST(makeRequest({ contentId }));
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body.success).toBe(false);
    expect(body.retrySafe).toBe(true);

    expect(
      adminUpdates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "failed" &&
          entry.values.retry_safe === true &&
          entry.values.manual_review_required === false
      )
    ).toBe(true);
  });

  it("requires manual review when publisher returns an ambiguous result", async () => {
    mocks.publishScheduledReel.mockResolvedValue({
      success: false,
      ambiguous: true,
      retrySafe: false,
      error: "Mock ambiguous publish result",
    });

    const response = await POST(makeRequest({ contentId }));
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body.success).toBe(false);
    expect(body.manualReviewRequired).toBe(true);

    expect(
      adminUpdates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "processing" &&
          entry.values.retry_safe === false &&
          entry.values.manual_review_required === true
      )
    ).toBe(true);
  });

  it("returns 200 when publishing succeeds", async () => {
    const response = await POST(makeRequest({ contentId }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.published).toBe(true);
    expect(body.mediaId).toBe("mock-media-123");

    expect(
      adminUpdates.some(
        (entry) =>
          entry.table === "content_publications" &&
          entry.values.status === "published" &&
          entry.values.platform_media_id === "mock-media-123" &&
          entry.values.retry_safe === false
      )
    ).toBe(true);
  });
});
