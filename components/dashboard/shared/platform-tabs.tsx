
"use client";

import {
  Camera,
  Users,
  Bookmark,
  MessageCircle,
} from "lucide-react";

type Platform = "Instagram" | "Facebook" | "Pinterest" | "Snapchat";

interface PlatformTabsProps {
  activePlatform: Platform;
  onChange: (platform: Platform) => void;
}

const platforms = [
  {
    id: "Instagram" as Platform,
    label: "Instagram",
    icon: Camera,
    color: "text-pink-600",
    activeBg: "bg-pink-50",
  },
  {
    id: "Facebook" as Platform,
    label: "Facebook",
    icon: Users,
    color: "text-blue-600",
    activeBg: "bg-blue-50",
  },
  {
    id: "Snapchat" as Platform,
    label: "Snapchat",
    icon: MessageCircle,
    color: "text-yellow-600",
    activeBg: "bg-yellow-50",
  },
  {
    id: "Pinterest" as Platform,
    label: "Pinterest",
    icon: Bookmark,
    color: "text-red-600",
    activeBg: "bg-red-50",
  },
];

export default function PlatformTabs({
  activePlatform,
  onChange,
}: PlatformTabsProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {platforms.map((platform) => {
          const active = activePlatform === platform.id;
          const Icon = platform.icon;

          return (
            <button
              key={platform.id}
              type="button"
              onClick={() => onChange(platform.id)}
              aria-pressed={active}
              className={`
                group relative flex min-h-12 items-center justify-center
                gap-2.5 rounded-xl border px-3 py-3
                text-sm font-semibold
                transition-all duration-200
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-blue-500
                focus-visible:ring-offset-2
                ${
                  active
                    ? `${platform.activeBg} border-blue-200 text-slate-900 shadow-sm`
                    : "border-transparent bg-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                }
              `}
            >
              <span
                className={`
                  flex h-8 w-8 items-center justify-center
                  rounded-lg transition-all duration-200
                  ${
                    active
                      ? "bg-white shadow-sm"
                      : "bg-slate-100 group-hover:bg-white"
                  }
                `}
              >
                <Icon
                  size={18}
                  strokeWidth={2.2}
                  className={
                    active
                      ? platform.color
                      : "text-slate-500 group-hover:text-slate-700"
                  }
                />
              </span>

              <span>{platform.label}</span>

              {active && (
                <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-blue-600" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
