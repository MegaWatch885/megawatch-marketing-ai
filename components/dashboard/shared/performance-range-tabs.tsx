
"use client";

import { CalendarDays, CalendarRange, Infinity } from "lucide-react";

type PerformanceRange = 7 | 30 | "all";

interface PerformanceRangeTabsProps {
  value: PerformanceRange;
  onChange: (range: PerformanceRange) => void;
}

const ranges = [
  {
    label: "7 Days",
    value: 7 as PerformanceRange,
    icon: CalendarDays,
  },
  {
    label: "30 Days",
    value: 30 as PerformanceRange,
    icon: CalendarRange,
  },
  {
    label: "All Time",
    value: "all" as PerformanceRange,
    icon: Infinity,
  },
];

export default function PerformanceRangeTabs({
  value,
  onChange,
}: PerformanceRangeTabsProps) {
  return (
    <div
      className="
        inline-flex w-full items-center gap-1
        rounded-xl border border-slate-200
        bg-white p-1.5 shadow-sm
        sm:w-auto
      "
    >
      {ranges.map((range) => {
        const active = value === range.value;
        const Icon = range.icon;

        return (
          <button
            key={range.label}
            type="button"
            onClick={() => onChange(range.value)}
            aria-pressed={active}
            className={`
              relative flex min-h-10 flex-1 items-center
              justify-center gap-2 rounded-lg px-3 py-2.5
              text-xs font-semibold
              transition-all duration-200
              focus-visible:outline-none
              focus-visible:ring-2 focus-visible:ring-blue-500
              focus-visible:ring-offset-2
              sm:flex-none sm:px-4
              ${
                active
                  ? "bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-100"
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }
            `}
          >
            <Icon
              size={15}
              strokeWidth={2}
              className={
                active ? "text-blue-600" : "text-slate-400"
              }
            />

            <span>{range.label}</span>
          </button>
        );
      })}
    </div>
  );
}
