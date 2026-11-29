
"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface IntegrationCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBackground?: string;
  status?: ReactNode;
  action: ReactNode;
}

export default function IntegrationCard({
  title,
  description,
  icon: Icon,
  iconColor = "text-blue-600",
  iconBackground = "bg-blue-50",
  status,
  action,
}: IntegrationCardProps) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="flex items-start gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBackground}`}
        >
          <Icon size={21} className={iconColor} />
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-slate-900">
            {title}
          </h3>

          <p className="mt-1 text-sm leading-5 text-slate-500">
            {description}
          </p>
        </div>
      </div>

      {status && (
        <div className="mt-5 flex-1 text-sm text-slate-600">
          {status}
        </div>
      )}

      <div className="mt-5">
        {action}
      </div>
    </div>
  );
}
