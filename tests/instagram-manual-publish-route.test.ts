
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
        rpc: vi.fn(),
        storage: {
            from: vi.fn(),
        },
    },
    getAuthenticatedInstagramConnection: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
    createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/admin", () => ({
    supabaseAdmin: mocks.supabaseAdmin,
}));

vi.mock("@/lib/instagram/get-authenticated-connection", () => ({
    getAuthenticatedInstagramConnection:
        mocks.getAuthenticatedInstagramConnection,
}));

import { POST } from "../app/api/instagram/publish/route";

const contentId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";

const testContent = {
    id: contentId,
    user_id: userId,
    title: "Mock Test Reel",
    description: "Test description",
    storage_key: "mock-video.mp4",
    status: "draft",
    instagram_container_id: null,
};

const state = {
    authenticated: true,
    claimGranted: true,
    releaseResult: true as boolean,
    releaseError: null as { message: string } | null,
    markerError: null as { message: string } | null,
    containerFailure: false,
    containerStatus: "FINISHED",
    publishFailure: false,
    updates: [] as Array<{ table: string; values: any }>,
    fetchCalls: [] as Array<{ url: string; method: string }>,
};

function makeRequest(body?: unknown) {
    return new NextRequest(
        "http://localhost:3000/api/instagram/publish",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body ?? {}),
        }
    );
}

function makeQuery(table: string) {
    let operation = "select";
    let updateValues: any = null;

    const query: any = {
        select: vi.fn(() => {
            if (operation !== "update") {
                operation = "select";
            }
            return query;
        }),
        update: vi.fn((values) => {
            operation = "update";
            updateValues = values;
            state.updates.push({ table, values });
            return query;
        }),

        eq: vi.fn(() => query),
        neq: vi.fn(() => query),

        single: vi.fn(async () => ({
            data: table === "content" ? testContent : null,
            error: null,
        })),

        maybeSingle: vi.fn(async () => {
            if (
                table === "content_publications" &&
                operation === "update" &&
                updateValues?.publish_request_started_at
            ) {
                if (state.markerError) {
                    return {
                        data: null,
                        error: state.markerError,
                    };
                }

                return {
                    data: { id: "mock-publication-id" },
                    error: null,
                };
            }

            if (table === "content_ai") {
                return {
                    data: {
                        caption_1: "Mock test caption",
                        hashtags: ["MegaWatch", "#Movies"],
                        cta: "Follow for more",
                    },
                    error: null,
                };
            }

            return { data: null, error: null };
        }),

        then: (resolve: any, reject: any) =>
            Promise.resolve({ data: null, error: null }).then(resolve, reject),
    };

    return query;
}

function mockResponse(
    body: unknown,
    ok = true,
    status = 200
) {
    return {
        ok,
        status,
        json: async () => body,
    };
}

describe("Instagram manual publish API route", () => {
    beforeEach(() => {
        vi.clearAllMocks();

        Object.assign(state, {
            authenticated: true,
            claimGranted: true,
            releaseResult: true,
            releaseError: null,
            markerError: null,
            containerFailure: false,
            containerStatus: "FINISHED",
            publishFailure: false,
            updates: [],
            fetchCalls: [],
        });

        mocks.createClient.mockImplementation(async () => ({
            auth: {
                getUser: vi.fn(async () => ({
                    data: {
                        user: state.authenticated ? { id: userId } : null,
                    },
                    error: state.authenticated
                        ? null
                        : { message: "Not authenticated" },
                })),
            },

            from: vi.fn((table: string) => makeQuery(table)),

            rpc: vi.fn(async () => ({
                data: state.claimGranted,
                error: null,
            })),
        }));

        mocks.supabaseAdmin.from.mockImplementation((table: string) =>
            makeQuery(table)
        );

        mocks.supabaseAdmin.rpc.mockImplementation(async (name: string) => {
            if (name === "finish_manual_instagram_failure") {
                return {
                    data: state.releaseResult,
                    error: state.releaseError,
                };
            }

            return { data: null, error: null };
        });

        mocks.supabaseAdmin.storage.from.mockReturnValue({
            createSignedUrl: vi.fn(async () => ({
                data: {
                    signedUrl: "https://mock-storage.example/video.mp4",
                },
                error: null,
            })),
        });

        mocks.getAuthenticatedInstagramConnection.mockResolvedValue({
            connection: {
                access_token: "mock-access-token",
                instagram_user_id: "mock-instagram-user",
            },
            error: null,
            status: 200,
        });

        vi.stubGlobal(
            "fetch",
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const method = init?.method || "GET";

                state.fetchCalls.push({ url, method });

                if (url.endsWith("/media") && method === "POST") {
                    if (state.containerFailure) {
                        return mockResponse(
                            {
                                error: {
                                    message: "Mock container creation failure",
                                },
                            },
                            false,
                            500
                        );
                    }

                    return mockResponse({ id: "mock-container-123" });
                }

                if (url.includes("/media_publish")) {
                    if (state.publishFailure) {
                        return mockResponse(
                            {
                                error: {
                                    message: "Mock ambiguous publish result",
                                },
                            },
                            false,
                            500
                        );
                    }

                    return mockResponse({ id: "mock-media-123" });
                }

                if (url.includes("mock-container-123")) {
                    return mockResponse({
                        status_code: state.containerStatus,
                    });
                }

                if (url.includes("mock-media-123")) {
                    return mockResponse({
                        id: "mock-media-123",
                        permalink: "https://www.instagram.com/reel/mock123/",
                    });
                }

                throw new Error(`Unexpected mocked fetch URL: ${url}`);
            })
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it("returns 401 when the user is unauthenticated", async () => {
        state.authenticated = false;

        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(401);
        expect(body.success).toBe(false);
        expect(state.fetchCalls).toHaveLength(0);
    });

    it("returns 400 when the content ID is invalid", async () => {
        const response = await POST(
            makeRequest({ contentId: "invalid-id" })
        );

        const body = await response.json();

        expect(response.status).toBe(400);
        expect(body.success).toBe(false);
        expect(state.fetchCalls).toHaveLength(0);
    });

    it("returns 409 when the atomic publishing claim is rejected", async () => {
        state.claimGranted = false;

        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(409);
        expect(body.success).toBe(false);
        expect(state.fetchCalls).toHaveLength(0);
    });

    it("requires manual review when safe-release RPC returns false", async () => {
        state.containerStatus = "ERROR";
        state.releaseResult = false;

        const response = await POST(makeRequest({ contentId }));

        expect(response.status).toBe(422);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.manual_review_required === true &&
                    entry.values.retry_safe === false
            )
        ).toBe(true);

        expect(
            state.fetchCalls.some((call) =>
                call.url.includes("/media_publish")
            )
        ).toBe(false);
    });

    it("requires manual review when safe-release RPC returns an error", async () => {
        state.containerStatus = "ERROR";
        state.releaseError = {
            message: "Mock RPC failure",
        };

        const response = await POST(makeRequest({ contentId }));

        expect(response.status).toBe(422);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.manual_review_required === true
            )
        ).toBe(true);

        expect(
            state.fetchCalls.some((call) =>
                call.url.includes("/media_publish")
            )
        ).toBe(false);
    });

    it("requires manual review when container creation is ambiguous", async () => {
        state.containerFailure = true;

        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(502);
        expect(body.manualReviewRequired).toBe(true);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.status === "processing" &&
                    entry.values.retry_safe === false &&
                    entry.values.manual_review_required === true
            )
        ).toBe(true);

        expect(
            state.fetchCalls.some((call) =>
                call.url.includes("/media_publish")
            )
        ).toBe(false);
    });

    it("does not call media_publish when the publish-start marker fails", async () => {
        state.markerError = {
            message: "Mock marker database failure",
        };

        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(500);
        expect(body.manualReviewRequired).toBe(true);

        expect(
            state.fetchCalls.some((call) =>
                call.url.includes("/media_publish")
            )
        ).toBe(false);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.manual_review_required === true
            )
        ).toBe(true);
    });

    it("requires manual review after an ambiguous media_publish response", async () => {
        state.publishFailure = true;

        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(202);
        expect(body.manualReviewRequired).toBe(true);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.manual_review_required === true &&
                    entry.values.retry_safe === false
            )
        ).toBe(true);
    });

    it("synchronizes both database records after confirmed mocked publishing", async () => {
        const response = await POST(makeRequest({ contentId }));
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.success).toBe(true);
        expect(body.instagramMediaId).toBe("mock-media-123");

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content" &&
                    entry.values.status === "published" &&
                    entry.values.instagram_media_id === "mock-media-123"
            )
        ).toBe(true);

        expect(
            state.updates.some(
                (entry) =>
                    entry.table === "content_publications" &&
                    entry.values.status === "published" &&
                    entry.values.platform_media_id === "mock-media-123" &&
                    entry.values.retry_safe === false &&
                    entry.values.manual_review_required === false
            )
        ).toBe(true);
    });
});
