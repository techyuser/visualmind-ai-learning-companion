"use client";

import { RotateCcw, Award, Compass } from "lucide-react";
import type { RunState, UnderstandingLabel } from "@/lib/tutor-schema";

interface RunSummaryProps {
  run: RunState;
  onStartNewRun: () => void;
}

function getLabelStyle(label: UnderstandingLabel | null | undefined): string {
  switch (label) {
    case "Demonstrated Understanding":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "Developing":
      return "border-indigo-200 bg-indigo-50 text-indigo-800";
    case "Getting Started":
    default:
      return "border-amber-200 bg-amber-50 text-amber-900";
  }
}

export function RunSummary({ run, onStartNewRun }: RunSummaryProps) {
  if (run.status !== "completed") {
    return null;
  }

  return (
    <section
      aria-label="Run Summary"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-stone-900">
            Session Summary
          </h2>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getLabelStyle(
            run.label
          )}`}
        >
          {run.label ?? "Getting Started"}
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {run.summary && (
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
              Evidence &amp; Assessment
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-stone-700">
              {run.summary}
            </p>
          </div>
        )}

        {run.nextStep && (
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
              <Compass className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span>Recommended Next Step</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-indigo-950">
              {run.nextStep}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onStartNewRun}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Start New Run</span>
        </button>
      </div>
    </section>
  );
}
