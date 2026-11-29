
"use client";

import {
  Lightbulb,
  TrendingUp,
  AlertCircle,
  Info,
} from "lucide-react";

export interface ContentRecommendation {
  title: string;
  reason: string;
  type: "success" | "caution" | "suggestion";
}

interface ContentRecommendationsProps {
  title: string;
  description: string;
  recommendations: ContentRecommendation[];
  emptyMessage: string;
}

const recommendationStyles = {
  success: {
    label: "Opportunity",
    icon: TrendingUp,
    className: "border-green-200 bg-green-50 text-green-700",
  },
  caution: {
    label: "Needs data",
    icon: AlertCircle,
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  suggestion: {
    label: "Suggestion",
    icon: Info,
    className: "border-blue-200 bg-blue-50 text-blue-700",
  },
};

export default function ContentRecommendations({
  title,
  description,
  recommendations,
  emptyMessage,
}: ContentRecommendationsProps) {
  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50">
          <Lightbulb size={21} className="text-blue-600" />
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {title}
          </h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">
            {description}
          </p>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <Lightbulb
            size={24}
            className="mx-auto mb-2 text-slate-400"
          />
          <p className="text-sm text-slate-500">
            {emptyMessage}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recommendations.map((item, index) => {
            const style =
              recommendationStyles[item.type] ??
              recommendationStyles.suggestion;

            const Icon = style.icon;

            return (
              <article
                key={`${item.title}-${index}`}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${style.className}`}
                >
                  <Icon size={13} />
                  {style.label}
                </span>

                <h3 className="mt-4 text-base font-semibold leading-6 text-slate-900">
                  {item.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {item.reason}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
