
"use client";

import type { ReactNode } from "react";
import { Sparkles, Lightbulb, AlertCircle } from "lucide-react";

export interface SuggestedIdea {
  sourceTitle: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  cta: string;
  reason: string;
}

interface SuggestedIdeasProps {
  title: string;
  description: string;
  sourceLabel: string;
  ideas: SuggestedIdea[];
  onGenerate: () => void;
  isGenerating: boolean;
  disabled?: boolean;
  error?: string;
  emptyMessage: string;
  generatingMessage: string;
  generatingDescription: string;
}

export default function SuggestedIdeas({
  title,
  description,
  sourceLabel,
  ideas,
  onGenerate,
  isGenerating,
  disabled = false,
  error,
  emptyMessage,
  generatingMessage,
  generatingDescription,
}: SuggestedIdeasProps) {
  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50">
            <Sparkles size={21} className="text-blue-600" />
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

        <button
          type="button"
          onClick={onGenerate}
          disabled={disabled || isGenerating}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles size={16} />
          {isGenerating ? "Generating..." : "Generate Ideas"}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Generating */}
      {isGenerating && (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white">
            <Sparkles size={19} className="animate-pulse text-blue-600" />
          </div>

          <div>
            <p className="text-sm font-semibold text-blue-900">
              {generatingMessage}
            </p>
            <p className="mt-1 text-xs text-blue-700">
              {generatingDescription}
            </p>
          </div>
        </div>
      )}

      {/* Empty state */}
      {ideas.length === 0 && !error && !isGenerating && (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5">
          <Lightbulb
            size={20}
            className="mt-0.5 shrink-0 text-amber-500"
          />
          <p className="text-sm leading-6 text-slate-600">
            {emptyMessage}
          </p>
        </div>
      )}

      {/* Ideas */}
      {ideas.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ideas.map((idea, index) => (
            <article
              key={`${idea.title}-${index}`}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
            >
              <div className="mb-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {sourceLabel}
                </p>

                <p className="mt-1 text-sm font-semibold leading-5 text-blue-700">
                  {idea.sourceTitle}
                </p>
              </div>

              <h3 className="text-base font-bold leading-6 text-slate-900">
                {idea.title}
              </h3>

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                  Hook
                </p>
                <p className="mt-1 text-sm leading-6 text-slate-700">
                  {idea.hook}
                </p>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Caption
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                  {idea.caption}
                </p>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Hashtags
                  </p>
                  <p className="mt-1 break-words text-sm leading-5 text-slate-600">
                    {idea.hashtags}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Call to Action
                  </p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    {idea.cta}
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-500">
                  Why this idea?
                </p>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  {idea.reason}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
