"use client";

import { useEffect, useState } from "react";
import { Play, Pause, SkipBack, SkipForward, RotateCcw } from "lucide-react";
import type { ArrayStep } from "@/lib/tutor-schema";

interface ArrayVisualizerProps {
  steps: ArrayStep[];
  autoPlay?: boolean;
}

export function ArrayVisualizer({
  steps,
  autoPlay = false,
}: ArrayVisualizerProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(autoPlay);

  const safeIdx = Math.min(stepIdx, Math.max(0, steps.length - 1));
  const current = steps[safeIdx];

  useEffect(() => {
    if (!isPlaying || steps.length <= 1) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1400);
    return () => clearInterval(timer);
  }, [isPlaying, steps.length]);

  if (!current) return null;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      {/* Step Header & Controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
          Step {safeIdx + 1} of {steps.length}
        </span>

        {steps.length > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
              aria-label="Reset animation"
              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx((p) => Math.max(0, p - 1));
              }}
              disabled={safeIdx === 0}
              aria-label="Previous step"
              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (safeIdx >= steps.length - 1) setStepIdx(0);
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? "Pause animation" : "Play animation"}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-indigo-700"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Play</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx((p) => Math.min(steps.length - 1, p + 1));
              }}
              disabled={safeIdx >= steps.length - 1}
              aria-label="Next step"
              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Step Description */}
      <p className="mb-4 rounded-lg bg-stone-50 px-3 py-2 text-xs leading-relaxed text-stone-700 dark:bg-stone-800/80 dark:text-stone-300">
        {current.label}
      </p>

      {/* Animated Blocks */}
      <div className="overflow-x-auto pb-2 pt-2">
        <div className="inline-flex min-w-full gap-2">
          {current.array.map((val, idx) => {
            const isFound = current.foundIndex === idx;
            const isSwapped = current.swappedIndices?.includes(idx);
            const isMid = current.mid === idx;
            const isActive = current.activeIndices?.includes(idx);
            const isSorted = current.sortedIndices?.includes(idx);
            const isEliminated = current.eliminatedIndices?.includes(idx);
            const isLow = current.low === idx;
            const isHigh = current.high === idx;

            let blockClass =
              "border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200";
            if (isFound) {
              blockClass =
                "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-200 -translate-y-1.5 scale-105 shadow-sm dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-500/30";
            } else if (isSwapped) {
              blockClass =
                "border-amber-500 bg-amber-50 text-amber-900 -translate-y-2 scale-105 shadow-sm dark:bg-amber-950/70 dark:text-amber-200";
            } else if (isMid || isActive) {
              blockClass =
                "border-indigo-700 bg-indigo-600 text-white -translate-y-1.5 scale-105 shadow-md dark:border-indigo-400";
            } else if (isSorted) {
              blockClass =
                "border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300";
            } else if (isEliminated) {
              blockClass =
                "border-stone-200 bg-stone-100 text-stone-400 opacity-35 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-600";
            }

            return (
              <div
                key={idx}
                className="flex flex-1 flex-col items-center gap-1"
              >
                <div
                  className={`flex h-11 min-w-[2.5rem] w-full items-center justify-center rounded-xl border font-mono text-sm font-semibold transition-all duration-500 ease-out ${blockClass}`}
                >
                  {val}
                </div>
                <span className="font-mono text-[10px] text-stone-400 dark:text-stone-500">
                  [{idx}]
                </span>
                {/* Pointers */}
                <div className="flex min-h-[16px] flex-wrap justify-center gap-0.5">
                  {isLow && (
                    <span className="rounded bg-sky-100 px-1 font-mono text-[9px] font-bold text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                      L
                    </span>
                  )}
                  {isMid && (
                    <span className="rounded bg-indigo-100 px-1 font-mono text-[9px] font-bold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                      M
                    </span>
                  )}
                  {isHigh && (
                    <span className="rounded bg-purple-100 px-1 font-mono text-[9px] font-bold text-purple-800 dark:bg-purple-950/70 dark:text-purple-300">
                      H
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Progress Dots */}
      {steps.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {steps.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(i);
              }}
              aria-label={`Jump to step ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === safeIdx ? "w-5 bg-indigo-600" : "w-1.5 bg-stone-300 dark:bg-stone-700"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
