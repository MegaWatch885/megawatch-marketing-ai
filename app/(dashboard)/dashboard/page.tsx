"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getInstagramPerformanceHistory, getTopPerformingReels, getContentRecommendations, } from "@/services/performance.service";
import { generateSuggestedReels, generateSuggestedFacebookPosts, generateFacebookContentRecommendations, } from "@/services/ai.service";
import type { ReelIdea } from "@/services/ai/provider";
import { getTopFacebookPosts } from "@/services/facebook-performance.service";
import { Eye, Users, Activity, Clapperboard, TrendingUp, Heart, MessageCircle, Send, Bookmark, Camera, Download, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import {
  type CreateContentPayload,
} from "@/services/content.service";

import UploadModal from "@/components/content/upload-modal";
import Button from "@/components/ui/button";
import PlatformPerformanceChart from "@/components/dashboard/platform-performance-chart";
import PlatformTabs from "@/components/dashboard/shared/platform-tabs";
import PerformanceRangeTabs from "@/components/dashboard/shared/performance-range-tabs";
import DashboardHeader from "@/components/dashboard/shared/dashboard-header";
import StatCard from "@/components/dashboard/shared/stat-card";
import IntegrationCard from "@/components/dashboard/shared/integration-card";
import SuggestedIdeas from "@/components/dashboard/shared/suggested-ideas";
import ContentRecommendations from "@/components/dashboard/shared/content-recommendations";
import TopPerformingContent from "@/components/dashboard/shared/top-performing-content";
import PerformanceComparison from "@/components/dashboard/shared/performance-comparison";
import DashboardOverview from "@/components/dashboard/shared/dashboard-overview";




import {
  createContent,
  updateContentStatus,
} from "@/services/content.service";

import { getDashboardData } from "@/services/analytics.service";
import { uploadVideo } from "@/services/storage.service";

interface DashboardData {
  total: number;
  uploaded: number;
  processing: number;
  ready: number;
  scheduled: number;
  published: number;

  aiReady: number;
  aiPending: number;

  topCategory: string | null;
  topTone: string | null;
  averageConfidence: number;


  instagramPerformance: {
    reelsTracked: number;
    views: number;
    reach: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    engagementRate: number;
  };

  nextScheduled: any | null;
  upcoming: any[];
  publishingActivity: any[];
  actionNeeded: any[];
  recent: any[];

  retryablePublications: any[];
}

export default function DashboardPage() {
  const [data, setData] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [isUploadOpen, setIsUploadOpen] =
    useState(false);

  const [refreshing, setRefreshing] = useState(false);

  const [activePlatform, setActivePlatform] = useState<
    "Instagram" | "Facebook" | "Pinterest" | "Snapchat"
  >("Instagram");

  const platformConfig = {
    Instagram: {
      accountLabel: "Instagram Account",
      syncLabel: "Sync Instagram",
      importLabel: "Import Reels",
      contentLabel: "Reels",
      metrics: [
        "Views",
        "Reach",
        "Engagement",
        "Followers",
      ],
    },
    Facebook: {
      accountLabel: "Facebook Page",
      syncLabel: "Sync Facebook",
      importLabel: "Import Posts",
      contentLabel: "Posts",
      metrics: [
        "Impressions",
        "Reach",
        "Engagement",
        "Followers",
      ],
    },
    Pinterest: {
      accountLabel: "Pinterest Account",
      syncLabel: "Sync Pinterest",
      importLabel: "Import Pins",
      contentLabel: "Pins",
      metrics: [
        "Impressions",
        "Saves",
        "Outbound Clicks",
        "Engagement",
      ],
    },
    Snapchat: {
      accountLabel: "Snapchat Account",
      syncLabel: "Sync Snapchat",
      importLabel: "Import Stories",
      contentLabel: "Stories & Spotlight",
      metrics: [
        "Views",
        "Reach",
        "Engagement",
        "Subscribers",
      ],
    },
  }[activePlatform];



  const [syncingInstagram, setSyncingInstagram] = useState(false);
  const [instagramSyncMessage, setInstagramSyncMessage] = useState("");

  const [recommendations, setRecommendations] = useState<
    Awaited<ReturnType<typeof getContentRecommendations>>
  >([]);

  const [suggestedReels, setSuggestedReels] = useState<
    Awaited<ReturnType<typeof generateSuggestedReels>>
  >([]);

  const [isGeneratingIdeas, setIsGeneratingIdeas] = useState(false);
  const [ideasError, setIdeasError] = useState("");

  const [instagramHistory, setInstagramHistory] = useState<
    {
      date: string;
      views: number;
      reach: number;
      likes: number;
      comments: number;
      shares: number;
      saves: number;
    }[]
  >([]);


  const [importingInstagram, setImportingInstagram] = useState(false);
  const [instagramImportMessage, setInstagramImportMessage] = useState("");
  const [instagramConnected, setInstagramConnected] = useState(false);
  const [instagramUsername, setInstagramUsername] = useState<string | null>(null);
  const [checkingInstagram, setCheckingInstagram] = useState(true);

  const [performanceRange, setPerformanceRange] = useState<
    7 | 30 | "all"
  >(7);

  const [facebookRange, setFacebookRange] = useState<
    7 | 30 | "all"
  >(7);

  const [retryingContentId, setRetryingContentId] =
    useState<string | null>(null);

  const [retryMessage, setRetryMessage] = useState("");


  const [topReels, setTopReels] = useState<{
    topByViews: {
      content_id: string;
      title: string;
      views: number;
      reach: number;
      likes: number;
      comments: number;
      shares: number;
      saves: number;
      engagement_rate: number;
    }[];
    topByEngagement: {
      content_id: string;
      title: string;
      views: number;
      reach: number;
      likes: number;
      comments: number;
      shares: number;
      saves: number;
      engagement_rate: number;
    }[];
  }>({
    topByViews: [],
    topByEngagement: [],
  });


  const [facebookConnected, setFacebookConnected] = useState(false);
  const [facebookPageName, setFacebookPageName] = useState("");
  const [facebookStatusLoading, setFacebookStatusLoading] = useState(false);
  const [facebookStatusMessage, setFacebookStatusMessage] = useState("");

  const [syncingFacebook, setSyncingFacebook] = useState(false);
  const [facebookInsights, setFacebookInsights] = useState<any>(null);
  const [facebookSyncMessage, setFacebookSyncMessage] = useState("");
  const [importingFacebook, setImportingFacebook] = useState(false);
  const [facebookImportMessage, setFacebookImportMessage] = useState("");


  const [facebookRecommendations, setFacebookRecommendations] =
    useState<
      Awaited<
        ReturnType<typeof generateFacebookContentRecommendations>
      >
    >([]);

  const [suggestedFacebookPosts, setSuggestedFacebookPosts] =
    useState<ReelIdea[]>([]);

  const [isGeneratingFacebookIdeas, setIsGeneratingFacebookIdeas] =
    useState(false);

  const facebookPostPerformance = getTopFacebookPosts(
    facebookInsights?.recentPosts ?? []
  );

  const [facebookIdeasError, setFacebookIdeasError] =
    useState("");



  const handleInstagramSync = async () => {
    setSyncingInstagram(true);
    setInstagramSyncMessage("");

    try {
      const response = await fetch("/api/instagram/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ limit: 25 }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Instagram sync failed"
        );
      }

      // Refresh dashboard metrics after syncing.
      await loadDashboard(false);

      setInstagramSyncMessage(
        `Sync complete! ${result.synced} reels synced, ${result.inserted} inserted, ${result.updated} updated.`
      );

      if (result.errors?.length > 0) {
        setInstagramSyncMessage(
          (current) =>
            `${current} ${result.errors.length} item(s) had errors.`
        );
      }
    } catch (error) {
      setInstagramSyncMessage(
        error instanceof Error
          ? error.message
          : "Instagram sync failed."
      );
    } finally {
      setSyncingInstagram(false);
    }
  };

  const handleInstagramRetry = async (contentId: string) => {
    if (retryingContentId) return;

    setRetryingContentId(contentId);
    setRetryMessage("");

    try {
      const response = await fetch("/api/instagram/retry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ contentId }),
      });

      const result = await response.json();

      if (result.retrySafe === true) {
        await loadDashboard(false);

        setRetryMessage(
          "Instagram failed before publishing. This publication is still safe to retry."
        );

        return;
      }

      if (result.manualReviewRequired === true) {
        await loadDashboard(false);

        setRetryMessage(
          result.error || "Manual review is required. Do not retry this Reel."
        );

        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Instagram retry could not be started."
        );
      }

      await loadDashboard(false);

      setRetryMessage(
        result.published
          ? "Instagram Reel published successfully."
          : "Retry request completed."
      );


    } catch (error) {
      setRetryMessage(
        error instanceof Error
          ? error.message
          : "Instagram retry failed."
      );
    } finally {
      setRetryingContentId(null);
    }
  };


  const handleInstagramImport = async () => {
    if (importingInstagram) return;

    setImportingInstagram(true);
    setInstagramImportMessage("");

    try {
      const response = await fetch("/api/instagram/import", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Instagram posts import nahi ho sake."
        );
      }

      setInstagramImportMessage(
        `Import complete: ${result.importedCount ?? 0} new posts, ${result.alreadyImportedCount ?? 0
        } already imported.`
      );
    } catch (error) {
      setInstagramImportMessage(
        error instanceof Error
          ? error.message
          : "Instagram import failed."
      );
    } finally {
      setImportingInstagram(false);
    }
  };


  // --------------------------------
  // FACEBOOK INTEGRATION & METRICS SYNC AND IMPORT
  // --------------------------------


  const checkFacebookConnection = async () => {
    setFacebookStatusLoading(true);
    setFacebookStatusMessage("");

    try {
      const response = await fetch("/api/facebook/connect/status", {
        method: "GET",
        cache: "no-store",
      });

      const result = await response.json();

      setFacebookConnected(result.connected === true);
      setFacebookPageName(
        typeof result.pageName === "string" ? result.pageName : ""
      );
      setFacebookStatusMessage(
        result.message ||
        result.error ||
        (result.connected
          ? "Facebook connected."
          : "Facebook is not connected.")
      );
    } catch {
      setFacebookConnected(false);
      setFacebookPageName("");
      setFacebookStatusMessage("Could not check Facebook connection.");
    } finally {
      setFacebookStatusLoading(false);
    }
  };


  const handleFacebookImport = async () => {
    if (importingFacebook) return;

    setImportingFacebook(true);
    setFacebookImportMessage("");

    try {
      const response = await fetch("/api/facebook/import", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Facebook posts import nahi ho sake."
        );
      }

      setFacebookImportMessage(
        `Import complete: ${result.importedCount ?? 0} new posts, ${result.alreadyImportedCount ?? 0
        } already imported.`
      );

      // Refresh dashboard data after importing posts.
      await loadDashboard(false);
    } catch (error) {
      setFacebookImportMessage(
        error instanceof Error
          ? error.message
          : "Facebook import failed."
      );
    } finally {
      setImportingFacebook(false);
    }
  };


  const handleFacebookSync = async (forceRefresh = true) => {
    setSyncingFacebook(true);
    setFacebookSyncMessage("");

    const rangeParam =
      facebookRange === "all"
        ? "all=true"
        : `days=${facebookRange}`;

    try {
      const refreshParam = forceRefresh ? "&refresh=1" : "";

      const response = await fetch(
        `/api/facebook/insights?${rangeParam}${refreshParam}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        setFacebookSyncMessage(
          result.error ||
          result.message ||
          "Facebook Insights sync failed."
        );
        return;
      }

      setFacebookInsights(result);

      if (!forceRefresh && result.cached) {
        setFacebookSyncMessage(
          "Showing saved data. Updating in background..."
        );

        void (async () => {
          try {
            const refreshResponse = await fetch(
              `/api/facebook/insights?${rangeParam}&refresh=1`,
              {
                method: "GET",
                cache: "no-store",
              }
            );

            const freshResult = await refreshResponse.json();

            if (refreshResponse.ok && freshResult.success) {
              setFacebookInsights(freshResult);

              setFacebookSyncMessage(
                `Facebook Insights updated. Last synced: ${freshResult.syncedAt
                  ? new Date(freshResult.syncedAt).toLocaleString()
                  : new Date().toLocaleString()
                }`
              );
            } else {
              setFacebookSyncMessage(
                "Showing saved data. Background refresh failed; try refreshing manually."
              );
            }
          } catch (error) {
            console.error(
              "Facebook background refresh failed:",
              error
            );

            setFacebookSyncMessage(
              "Showing saved data. Background refresh failed; try refreshing manually."
            );
          }
        })();

        return;
      }

      setFacebookSyncMessage(
        result.cached
          ? `Showing saved Facebook Insights. Last synced: ${result.syncedAt
            ? new Date(result.syncedAt).toLocaleString()
            : "previously"
          }`
          : result.message ||
          "Facebook Insights synced successfully."
      );
    } catch (error) {
      console.error("Facebook sync failed:", error);

      setFacebookSyncMessage(
        "Could not connect to Facebook Insights. Please try again."
      );
    } finally {
      setSyncingFacebook(false);
    }
  };


  const getFacebookDailyData = (metric: string) => {
    const entries = facebookInsights?.metrics?.[metric] ?? [];

    const values = entries.flatMap(
      (entry: {
        values?: Array<{
          value?: number | Record<string, number>;
          end_time?: string;
        }>;
      }) =>
        (entry.values ?? []).flatMap((item) => {
          if (
            typeof item.value !== "number" ||
            !item.end_time
          ) {
            return [];
          }

          return [
            {
              end_time: item.end_time,
              value: item.value,
            },
          ];
        })
    );

    return values.sort(
      (a: { end_time: string }, b: { end_time: string }) =>
        new Date(a.end_time).getTime() -
        new Date(b.end_time).getTime()
    );
  };


  // --------------------------------
  // UPLOAD
  // --------------------------------


  async function handleUpload(
    payload: CreateContentPayload,
    file: File,
    thumbnailFile?: File
  ) {
    try {
      const uploadResult = await uploadVideo(file);

      await createContent({
        ...payload,
        storage_key: uploadResult.path,
      });

      await loadDashboard(false);
    } catch (error) {
      console.error("Dashboard upload error:", error);
      throw error;
    }
  }

  // --------------------------------
  // STATUS LABEL
  // --------------------------------

  function getStatusLabel(
    status: string
  ) {
    switch (status) {
      case "uploaded":
        return "Uploaded";

      case "processing":
        return "Processing";

      case "ready":
        return "Ready";

      case "scheduled":
        return "Scheduled";

      case "published":
        return "Published";

      default:
        return status;
    }
  }

  // --------------------------------
  // STATUS STYLE
  // --------------------------------

  function getStatusClass(
    status: string
  ) {
    switch (status) {
      case "uploaded":
        return "bg-gray-100 text-gray-700";

      case "processing":
        return "bg-yellow-100 text-yellow-700";

      case "ready":
        return "bg-blue-100 text-blue-700";

      case "scheduled":
        return "bg-purple-100 text-purple-700";

      case "published":
        return "bg-green-100 text-green-700";

      default:
        return "bg-gray-100 text-gray-700";
    }
  }

  // --------------------------------
  // Function For Facbook & Instagram Generate ideas
  // --------------------------------

  async function handleGenerateIdeas() {
    setIsGeneratingIdeas(true);
    setIdeasError("");

    try {
      const ideas = await generateSuggestedReels();
      setSuggestedReels(ideas);
    } catch (error) {
      console.error("Failed to generate Reel ideas:", error);
      setIdeasError(
        error instanceof Error
          ? error.message
          : "Could not generate Reel ideas."
      );
    } finally {
      setIsGeneratingIdeas(false);
    }
  }

  async function handleGenerateFacebookIdeas() {
    setIsGeneratingFacebookIdeas(true);
    setFacebookIdeasError("");

    try {
      const posts = facebookInsights?.recentPosts ?? [];

      if (posts.length === 0) {
        setSuggestedFacebookPosts([]);
        setFacebookIdeasError(
          "Sync Facebook posts first to generate content ideas."
        );
        return;
      }

      const ideas = await generateSuggestedFacebookPosts(posts);

      setSuggestedFacebookPosts(ideas);

      if (ideas.length === 0) {
        setFacebookIdeasError(
          "Not enough Facebook post data to generate ideas. Sync more posts and try again."
        );
      }
    } catch (error) {
      console.error(
        "Failed to generate Facebook content ideas:",
        error
      );

      setFacebookIdeasError(
        error instanceof Error
          ? error.message
          : "Could not generate Facebook content ideas."
      );
    } finally {
      setIsGeneratingFacebookIdeas(false);
    }
  }


  // --------------------------------
  //  LOADDATA & USE EFFECTS
  // --------------------------------


  async function loadDashboard(showLoader = true) {
    try {
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      const result = await getDashboardData();
      setData(result);

      const topReelsResult = await getTopPerformingReels();
      setTopReels(topReelsResult);


      const recommendationsResult = await getContentRecommendations();
      setRecommendations(recommendationsResult);

    } catch (error) {
      console.error("Dashboard load error:", error);
    } finally {
      if (showLoader) {
        setLoading(false);
      } else {
        setRefreshing(false);
      }
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);


  useEffect(() => {
    async function loadPerformanceHistory() {
      try {
        const days =
          performanceRange === "all"
            ? undefined
            : performanceRange;

        console.log("Selected range:", performanceRange);
        console.log("Days passed to service:", days);

        const history = await getInstagramPerformanceHistory(days);

        console.log("Returned history:", history);
        console.log(
          "Returned dates:",
          history.map((item) => item.date)
        );

        console.table(
          history.map((item) => ({
            date: item.date,
            views: item.views,
            reach: item.reach,
          }))
        );

        setInstagramHistory(history);
      } catch (error) {
        console.error("Performance history load error:", error);
      }
    }

    loadPerformanceHistory();
  }, [performanceRange]);



  useEffect(() => {
    let cancelled = false;

    async function loadInstagramStatus() {
      try {
        const response = await fetch("/api/instagram/status", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to check Instagram connection.");
        }

        const result = await response.json();

        if (!cancelled) {
          setInstagramConnected(Boolean(result.connected));
          setInstagramUsername(result.username ?? null);
        }
      } catch (error) {
        console.error("Instagram status check failed:", error);
      } finally {
        if (!cancelled) {
          setCheckingInstagram(false);
        }
      }
    }

    loadInstagramStatus();

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    if (activePlatform === "Facebook") {
      void checkFacebookConnection();
    }
  }, [activePlatform]);

  useEffect(() => {
    if (activePlatform !== "Facebook") return;

    void handleFacebookSync(false);
  }, [activePlatform, facebookRange]);



  useEffect(() => {
    let cancelled = false;

    async function loadFacebookRecommendations() {
      try {
        const posts = facebookInsights?.recentPosts ?? [];

        const result =
          await generateFacebookContentRecommendations(posts);

        if (!cancelled) {
          setFacebookRecommendations(result);
        }
      } catch (error) {
        console.error(
          "Facebook recommendations failed:",
          error
        );
      }
    }

    void loadFacebookRecommendations();

    return () => {
      cancelled = true;
    };
  }, [facebookInsights]);


  // --------------------------------
  // LOADING
  // --------------------------------

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex flex-col gap-2">
          <div className="h-9 w-40 rounded-lg bg-gray-200" />
          <div className="h-4 w-72 rounded bg-gray-100" />
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="bg-white border rounded-xl p-4">
              <div className="h-4 w-16 rounded bg-gray-200" />
              <div className="h-8 w-12 rounded bg-gray-200 mt-3" />
            </div>
          ))}
        </div>

        <div className="bg-white border rounded-xl p-5">
          <div className="h-6 w-40 rounded bg-gray-200" />
          <div className="h-4 w-72 rounded bg-gray-100 mt-2" />
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="border rounded-lg p-4">
                <div className="h-4 w-20 rounded bg-gray-200" />
                <div className="h-8 w-12 rounded bg-gray-200 mt-3" />
                <div className="h-2 w-full rounded-full bg-gray-100 mt-4" />
              </div>
            ))}
          </div>
          <div className="border rounded-lg p-4 mt-4">
            <div className="h-5 w-24 rounded bg-gray-200" />
            <div className="h-4 w-64 rounded bg-gray-100 mt-2" />
            <div className="h-3 w-full rounded-full bg-gray-100 mt-4" />
          </div>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <div className="h-6 w-48 rounded bg-gray-200" />
          <div className="h-4 w-64 rounded bg-gray-100 mt-2" />
          <div className="border rounded-xl p-5 mt-4">
            <div className="h-5 w-40 rounded bg-gray-200" />
            <div className="h-4 w-32 rounded bg-gray-100 mt-3" />
            <div className="h-6 w-56 rounded bg-gray-200 mt-2" />
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-full max-w-md bg-white border rounded-xl p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-xl">
            !
          </div>
          <h2 className="text-xl font-semibold mt-4">
            Dashboard unavailable
          </h2>
          <p className="text-gray-500 mt-2">
            We couldn't load your dashboard data. Please try again.
          </p>
          <div className="mt-5">
            <Button type="button" onClick={() => loadDashboard()}>
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">


      {/* ------------------------------------- HEADER ------------------------------------*/}

      <DashboardHeader
        activePlatform={activePlatform}
        onInstagramSync={handleInstagramSync}
        onFacebookSync={() => handleFacebookSync()}
        onRefresh={() => loadDashboard(false)}
        onUpload={() => setIsUploadOpen(true)}
        syncingInstagram={syncingInstagram}
        syncingFacebook={syncingFacebook}
        refreshing={refreshing}
      />

      {instagramSyncMessage && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-700"
        >
          {instagramSyncMessage}
        </div>
      )}


      {/* --------------------------------------- Platform Tabs ----------------------------------- */}
      <PlatformTabs
        activePlatform={activePlatform}
        onChange={setActivePlatform}
      />

      <div className="mb-4">
        <PerformanceRangeTabs
          value={
            activePlatform === "Facebook"
              ? facebookRange
              : performanceRange
          }
          onChange={
            activePlatform === "Facebook"
              ? setFacebookRange
              : setPerformanceRange
          }
        />
      </div>

      {/* -------------------------- INSTAGRAM CONNECT EDASHBOARD  ------------------------------------------------ */}


      {activePlatform === "Instagram" && (
        <>

          {/* INSTAGRAM ACCOUNT & CONTENT ACTIONS */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-slate-900">
                Instagram Integration
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage your Instagram connection, import posts and sync performance data.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

              {/* Instagram Account */}
              <IntegrationCard
                title="Instagram Account"
                description="Connect and manage your Instagram account."
                icon={Camera}
                iconColor="text-pink-600"
                iconBackground="bg-pink-50"
                status={
                  checkingInstagram ? (
                    <p>Checking Instagram connection...</p>
                  ) : instagramConnected ? (
                    <p className="font-medium text-emerald-700">
                      <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
                      Connected
                      {instagramUsername ? ` as @${instagramUsername}` : ""}
                    </p>
                  ) : (
                    <p className="text-slate-500">
                      No Instagram account connected.
                    </p>
                  )
                }
                action={
                  <button
                    type="button"
                    onClick={() => {
                      window.location.href = "/api/instagram/connect";
                    }}
                    disabled={checkingInstagram}
                    className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${instagramConnected
                      ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                  >
                    {checkingInstagram
                      ? "Checking..."
                      : instagramConnected
                        ? "Reconnect Account"
                        : "Connect Account"}
                  </button>
                }
              />

              {/* Import Posts */}
              <IntegrationCard
                title="Import Posts"
                description="Bring your existing Instagram posts into your Content Library."
                icon={Download}
                iconColor="text-violet-600"
                iconBackground="bg-violet-50"
                status={
                  <p className="text-slate-500">
                    Import your existing content to manage it from MegaWatch.
                  </p>
                }
                action={
                  <div>
                    <button
                      type="button"
                      onClick={handleInstagramImport}
                      disabled={importingInstagram}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {importingInstagram ? "Importing Posts..." : "Import Posts"}
                    </button>

                    {instagramImportMessage && (
                      <p role="status" className="mt-3 text-sm text-slate-600">
                        {instagramImportMessage}
                      </p>
                    )}
                  </div>
                }
              />

              {/* Sync Instagram */}
              <IntegrationCard
                title="Sync Instagram"
                description="Refresh saved Instagram performance and content data."
                icon={RefreshCw}
                iconColor="text-blue-600"
                iconBackground="bg-blue-50"
                status={
                  <p className="text-slate-500">
                    Keep your dashboard updated with the latest available data.
                  </p>
                }
                action={
                  <button
                    type="button"
                    onClick={handleInstagramSync}
                    disabled={syncingInstagram}
                    className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {syncingInstagram ? "Syncing..." : "Sync Instagram"}
                  </button>
                }
              />

            </div>
          </section>

          {/* INSTAGRAM PERFORMANCE */}

          <section className="mb-8">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                Instagram Performance
              </h2>
              <p className="text-sm text-gray-500">
                Latest saved performance across tracked Instagram content
              </p>
            </div>


            {/* INSTAGRAM Stats Cards  */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Reels Tracked",
                  value: data.instagramPerformance.reelsTracked.toLocaleString("en-IN"),
                  description: "Instagram reels in your tracking data",
                  icon: Clapperboard,
                  iconColor: "text-violet-600",
                  iconBackground: "bg-violet-50",
                },
                {
                  label: "Total Views",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.views
                  ),
                  description: "Total views across tracked content",
                  icon: Eye,
                  iconColor: "text-blue-600",
                  iconBackground: "bg-blue-50",
                },
                {
                  label: "Total Reach",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.reach
                  ),
                  description: "Accounts reached",
                  icon: Users,
                  iconColor: "text-cyan-600",
                  iconBackground: "bg-cyan-50",
                },
                {
                  label: "Engagement Rate",
                  value: `${data.instagramPerformance.engagementRate.toFixed(2)}%`,
                  description: "Average engagement rate",
                  icon: TrendingUp,
                  iconColor: "text-emerald-600",
                  iconBackground: "bg-emerald-50",
                },
                {
                  label: "Likes",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.likes
                  ),
                  description: "Total likes received",
                  icon: Heart,
                  iconColor: "text-rose-600",
                  iconBackground: "bg-rose-50",
                },
                {
                  label: "Comments",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.comments
                  ),
                  description: "Total comments received",
                  icon: MessageCircle,
                  iconColor: "text-indigo-600",
                  iconBackground: "bg-indigo-50",
                },
                {
                  label: "Shares",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.shares
                  ),
                  description: "Total content shares",
                  icon: Send,
                  iconColor: "text-sky-600",
                  iconBackground: "bg-sky-50",
                },
                {
                  label: "Saves",
                  value: new Intl.NumberFormat("en-IN").format(
                    data.instagramPerformance.saves
                  ),
                  description: "Total content saves",
                  icon: Bookmark,
                  iconColor: "text-amber-600",
                  iconBackground: "bg-amber-50",
                },
              ].map((stat) => (
                <StatCard
                  key={stat.label}
                  {...stat}
                />
              ))}
            </div>

          </section>

          {/* PLATFORM PERFORMANCE CHART */}
          <div className="mt-8">
            <PlatformPerformanceChart
              activePlatform={activePlatform}
              instagramData={instagramHistory}
              facebookViews={getFacebookDailyData("page_media_view")}
              facebookEngagements={getFacebookDailyData("page_post_engagements")}
            />
          </div>


          {/* Suggested Next Reels */}
          <SuggestedIdeas
            title="Suggested Next Reels"
            description="Generate new Reel ideas based on your best-performing topics."
            sourceLabel="Source Reel"
            ideas={suggestedReels}
            onGenerate={handleGenerateIdeas}
            isGenerating={isGeneratingIdeas}
            error={ideasError}
            emptyMessage="Click Generate Ideas to create your next Reel concepts."
            generatingMessage="Generating Reel ideas..."
            generatingDescription="Analysing your best-performing Reel topics."
          />


          {/* Content Recommendations */}
          <ContentRecommendations
            title="Content Recommendations"
            description="Suggestions based on your recorded Instagram performance."
            recommendations={recommendations}
            emptyMessage="Sync your Instagram content to generate recommendations."
          />


          {/* TOP PERFORMING REELS */}
          <TopPerformingContent
            platform="Instagram"
            instagramTopByViews={topReels.topByViews}
            instagramTopByEngagement={topReels.topByEngagement}
          />

          {/* REEL PERFORMANCE COMPARISON */}
          <PerformanceComparison
            platform="Instagram"
            instagramReels={topReels.topByViews}
          />

        </>
      )}


      {/* ------------------------------  FACEBOOK CONNECT EDASHBOARD ---------------------------------------------- */}


      {activePlatform === "Facebook" && (

        <>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-slate-900">
                Facebook Integration
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage your Facebook Page, import existing posts and sync performance data.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* FACEBOOK PAGE */}
              <IntegrationCard
                title="Facebook Page"
                description="Connect and manage your Facebook Page."
                icon={Users}
                iconColor="text-blue-600"
                iconBackground="bg-blue-50"
                status={
                  <div className="space-y-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {facebookConnected ? facebookPageName : "Facebook Page"}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {facebookStatusLoading
                          ? "Checking connection..."
                          : facebookStatusMessage || "Facebook connection not checked yet."}
                      </p>
                    </div>

                    <p className={`text-sm font-medium ${facebookConnected
                      ? "text-emerald-700"
                      : "text-slate-500"
                      }`}>
                      {facebookConnected ? "Connected" : "Not connected"}
                    </p>
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={() => void checkFacebookConnection()}
                    disabled={facebookStatusLoading}
                    className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${facebookConnected
                      ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                  >
                    {facebookStatusLoading
                      ? "Checking..."
                      : "Refresh Connection"}
                  </button>
                }
              />

              {/* IMPORT FACEBOOK POSTS */}
              <IntegrationCard
                title="Import Posts"
                description="Bring your existing Facebook Page posts into your Content Library."
                icon={Download}
                iconColor="text-violet-600"
                iconBackground="bg-violet-50"
                status={
                  <div className="space-y-3">
                    <p className="text-sm text-slate-500">
                      Import your existing Facebook content to manage it from MegaWatch.
                    </p>

                    {facebookImportMessage && (
                      <p
                        role="status"
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600"
                      >
                        {facebookImportMessage}
                      </p>
                    )}
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={handleFacebookImport}
                    disabled={importingFacebook || !facebookConnected}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {importingFacebook ? "Importing Posts..." : "Import Posts"}
                  </button>
                }
              />

              {/* SYNC FACEBOOK */}
              <IntegrationCard
                title="Sync Facebook"
                description="Refresh saved Facebook insights and content performance data."
                icon={RefreshCw}
                iconColor="text-blue-600"
                iconBackground="bg-blue-50"
                status={
                  <div className="space-y-3">
                    <p className="text-sm text-slate-500">
                      Keep your dashboard updated with the latest available Facebook data.
                    </p>

                    {facebookSyncMessage && (
                      <p
                        role="status"
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600"
                      >
                        {facebookSyncMessage}
                      </p>
                    )}
                  </div>
                }
                action={
                  <button
                    type="button"
                    onClick={() => void handleFacebookSync()}
                    disabled={syncingFacebook || !facebookConnected}
                    className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {syncingFacebook ? "Syncing..." : "Sync Facebook"}
                  </button>
                }
              />
            </div>
          </section>


          {/* Facebook Stats Card */}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                label: "Content Views",
                metric: "page_media_view",
                icon: Eye,
                iconColor: "text-blue-600",
                iconBackground: "bg-blue-50",
              },
              {
                label: "Page Follows",
                metric: "page_follows",
                icon: Users,
                iconColor: "text-violet-600",
                iconBackground: "bg-violet-50",
              },
              {
                label: "Post Engagements",
                metric: "page_post_engagements",
                icon: Activity,
                iconColor: "text-emerald-600",
                iconBackground: "bg-emerald-50",
              },
            ].map(({ label, metric, icon, iconColor, iconBackground }) => {
              const entries = facebookInsights?.metrics?.[metric] ?? [];

              const values = entries.flatMap(
                (entry: {
                  values?: Array<{
                    value?: number | Record<string, number>;
                  }>;
                }) => (entry.values ?? []).map((item) => item.value)
              );

              const total = values.reduce(
                (
                  sum: number,
                  value: number | Record<string, number> | undefined
                ) => {
                  if (typeof value === "number") return sum + value;

                  if (value && typeof value === "object") {
                    return (
                      sum +
                      Object.values(value).reduce(
                        (innerSum, number) =>
                          innerSum +
                          (typeof number === "number" ? number : 0),
                        0
                      )
                    );
                  }

                  return sum;
                },
                0
              );

              const isLifetimeMetric = metric === "page_follows";

              return (
                <StatCard
                  key={metric}
                  label={label}
                  value={
                    entries.length > 0
                      ? total.toLocaleString("en-IN")
                      : "—"
                  }
                  description={
                    entries.length === 0
                      ? "Sync to load data"
                      : isLifetimeMetric
                        ? "Reported values from Meta"
                        : "Total of returned daily values"
                  }
                  icon={icon}
                  iconColor={iconColor}
                  iconBackground={iconBackground}
                />
              );
            })}
          </div>


          {/* FACEBOOK PERFORMANCE CHART*/}

          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
                  <Users size={20} className="text-blue-600" />
                </div>

                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Facebook Performance
                  </h2>
                  <p className="text-sm text-slate-500">
                    Monitor your Facebook Page views and post engagements.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <PlatformPerformanceChart
                activePlatform={activePlatform}
                instagramData={instagramHistory}
                facebookViews={getFacebookDailyData("page_media_view")}
                facebookEngagements={getFacebookDailyData("page_post_engagements")}
              />
            </div>

          </section>


          {/* SUGGESTED FACEBOOK POSTS */}

          <SuggestedIdeas
            title="Suggested Facebook Posts"
            description="Generate Facebook content ideas based on your best-performing posts."
            sourceLabel="Source Facebook Post"
            ideas={suggestedFacebookPosts}
            onGenerate={handleGenerateFacebookIdeas}
            isGenerating={isGeneratingFacebookIdeas}
            disabled={
              syncingFacebook ||
              !facebookInsights?.recentPosts?.length
            }
            error={facebookIdeasError}
            emptyMessage="Sync your Facebook posts, then click Generate Ideas to create new content concepts."
            generatingMessage="Generating Facebook content ideas..."
            generatingDescription="Analysing your available post engagement data."
          />

          {/* FACEBOOK CONTENT RECOMMENDATIONS */}
          <ContentRecommendations
            title="Facebook Content Recommendations"
            description="Suggestions based on your Facebook post engagement."
            recommendations={facebookRecommendations}
            emptyMessage="Sync Facebook posts to generate recommendations."
          />

          {/* TOP PERFORMING FACEBOOK POSTS */}
          <TopPerformingContent
            platform="Facebook"
            facebookTopByEngagement={facebookPostPerformance.topByEngagement}
          />

          {/* FACEBOOK POST PERFORMANCE COMPARISON */}
          <PerformanceComparison
            platform="Facebook"
            facebookPosts={facebookPostPerformance.topByEngagement}
          />


          {/* Facebook Recent Posts */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Recent Facebook Posts
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Posts published during the selected {
                    facebookRange === "all" ? "all-time" : `${facebookRange}-day`
                  } period
                </p>
              </div>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
                {facebookInsights?.postMetrics?.postsCount ?? 0} posts
              </span>
            </div>

            {!facebookInsights ? (
              <p className="text-sm text-gray-500">
                Facebook insights load hone ka wait karein.
              </p>
            ) : facebookInsights.postsError ? (
              <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                <p className="font-semibold">Posts load nahi ho sake</p>
                <p className="mt-1">{facebookInsights.postsError}</p>
              </div>
            ) : !facebookInsights.recentPosts?.length ? (
              <div className="rounded-lg bg-gray-50 p-5 text-sm text-gray-600">
                Is date range mein koi Facebook post nahi mili.
              </div>
            ) : (
              <div className="space-y-4">
                {facebookInsights.recentPosts.map((post: {
                  id: string;
                  created_time?: string;
                  shares?: { count?: number };
                  reactions?: { summary?: { total_count?: number } };
                  comments?: { summary?: { total_count?: number } };
                  message?: string;
                  permalink_url?: string;
                }) => (
                  <div
                    key={post.id}
                    className="rounded-xl border border-gray-100 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="whitespace-pre-wrap break-words text-sm font-semibold text-gray-900">
                          {post.message?.trim() || "No text in this post"}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {post.created_time
                            ? new Date(post.created_time).toLocaleString()
                            : "Publish date unavailable"}
                        </p>
                      </div>

                      <a
                        href={post.permalink_url || `https://www.facebook.com/${post.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-blue-600 hover:underline"
                      >
                        View post ↗
                      </a>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
                      <span>
                        👍 Likes: {post.reactions?.summary?.total_count ?? 0}
                      </span>

                      <span>
                        💬 Comments: {post.comments?.summary?.total_count ?? 0}
                      </span>

                      {typeof post.shares?.count === "number" && (
                        <span>
                          ↗ Shares: {post.shares.count}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {facebookInsights?.postMetrics && (
              <div className="mt-6 border-t border-gray-200 pt-5">
                <h3 className="mb-3 font-semibold text-gray-900">
                  Engagement totals
                </h3>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">Posts</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {facebookInsights.postMetrics.postsCount}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">Likes</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {facebookInsights.postMetrics.likes}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">Comments</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {facebookInsights.postMetrics.comments}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3">
                    <p className="text-xs text-gray-500">Shares</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {facebookInsights.postMetrics.sharesAvailable
                        ? facebookInsights.postMetrics.shares
                        : "—"}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-gray-400">
                  Saves are not currently available through this API response.
                </p>
              </div>
            )}
          </div>



        </>

      )}

      {/* ------------------------------  Pintrest CONNECT EDASHBOARD ---------------------------------------------- */}


      {activePlatform === "Pinterest" && (
        <div className="rounded-xl bg-red-50 p-4">
          <p className="font-semibold text-red-900">Pinterest</p>
          <p className="mt-1 text-sm text-red-800">
            API access approval is pending. Connection will be enabled after approval.
          </p>
          <p className="mt-2 text-sm font-medium text-gray-500">
            {platformConfig.syncLabel} will be available after connection setup.
          </p>
        </div>
      )}

      {/* ------------------------------  Snapchat CONNECT EDASHBOARD ---------------------------------------------- */}

      {activePlatform === "Snapchat" && (
        <div className="rounded-xl bg-yellow-50 p-4">
          <p className="font-semibold text-yellow-900">Snapchat</p>
          <p className="mt-1 text-sm text-yellow-800">
            Snapchat API connection setup is pending.
          </p>
          <p className="mt-2 text-sm font-medium text-gray-500">
            {platformConfig.syncLabel} will be available after connection setup.
          </p>
        </div>
      )}


      <DashboardOverview
        data={data}
        isUploadOpen={isUploadOpen}
        setIsUploadOpen={setIsUploadOpen}
        handleUpload={handleUpload}
        retryingContentId={retryingContentId}
        retryMessage={retryMessage}
        onRetryPublication={handleInstagramRetry}
        getStatusClass={getStatusClass}
        getStatusLabel={getStatusLabel}
        uploadModal={
          <UploadModal
            open={isUploadOpen}
            onClose={() => setIsUploadOpen(false)}
            onUpload={handleUpload}
          />
        }
      />

    </div>
  );
}