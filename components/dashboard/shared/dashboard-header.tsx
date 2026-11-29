
"use client";

import {
  RefreshCw,
  Upload,
} from "lucide-react";

import Button from "@/components/ui/button";

type Platform =
  | "Instagram"
  | "Facebook"
  | "Pinterest"
  | "Snapchat";

interface DashboardHeaderProps {
  activePlatform: Platform;
  onInstagramSync: () => void;
  onFacebookSync: () => void;
  onRefresh: () => void;
  onUpload: () => void;
  syncingInstagram: boolean;
  syncingFacebook: boolean;
  refreshing: boolean;
}

export default function DashboardHeader({
  activePlatform,
  onInstagramSync,
  onFacebookSync,
  onRefresh,
  onUpload,
  syncingInstagram,
  syncingFacebook,
  refreshing,
}: DashboardHeaderProps) {
  const platformLabel =
    activePlatform === "Instagram"
      ? "Instagram"
      : activePlatform === "Facebook"
        ? "Facebook"
        : activePlatform;

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />

          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {platformLabel} Overview
          </span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Dashboard
        </h1>

        <p className="mt-1.5 text-sm text-slate-500">
          Manage, monitor and grow your social media presence.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {activePlatform === "Instagram" && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onInstagramSync}
            loading={syncingInstagram}
          >
            
            {syncingInstagram ? "Syncing Instagram..." : "Sync Instagram"}
          </Button>
        )}

        {activePlatform === "Facebook" && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={onFacebookSync}
            loading={syncingFacebook}
          >
            
            {syncingFacebook ? "Syncing Facebook..." : "Sync Facebook"}
          </Button>
        )}

        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={onRefresh}
          loading={refreshing}
        >
          <RefreshCw size={16} />
          Refresh
        </Button>

        <Button
          type="button"
          size="lg"
          onClick={onUpload}
        >
          <Upload size={16} />
          Upload Reel
        </Button>
      </div>
    </div>
  );
}
