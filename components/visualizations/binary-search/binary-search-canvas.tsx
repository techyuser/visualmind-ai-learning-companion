"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Target } from "lucide-react";
import type { VisualScene } from "@/types/visualmind";
import {
  PlaybackControls,
  PredictionCheckpoint,
} from "@/components/visualizations/playback-controls";

interface BinarySearchCanvasProps {
  scene: VisualScene;
}

export function BinarySearchCanvas({ scene }: BinarySearchCanvasProps) {
  const steps = scene.steps;
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [stepByStepMode, setStepByStepMode] = useState(true);
  const [showCaptions, setShowCaptions] = useState(true);
  const [showExplanation, setShowExplanation] = useState(true);
  const [selectedPrediction, setSelectedPrediction] = useState<number | null>(
    null
  );
  const [inspectedCellIdx, setInspectedCellIdx] = useState<number | null>(null);
  const [unlockedSteps, setUnlockedSteps] = useState<Record<number, boolean>>({
    0: true,
  });

  const current = steps[stepIdx] ?? steps[0];
  const rawState = current.visualState;
  const state = {
    array: rawState.array ?? [],
    target: rawState.target ?? 31,
    low: rawState.low ?? 0,
    high: rawState.high ?? 0,
    mid: rawState.mid ?? null,
    eliminatedIndices: rawState.eliminatedIndices ?? [],
    foundIndex: rawState.foundIndex ?? null,
    comparison: rawState.comparison,
    inspectedCount: rawState.inspectedCount ?? 0,
  };

  const hasCheckpoint =
    Boolean(current.checkpointQuestion) &&
    Boolean(current.checkpointOptions?.length);
  const isCheckpointPending =
    stepByStepMode && hasCheckpoint && !unlockedSteps[stepIdx + 1];

  useEffect(() => {
    if (!isPlaying || stepIdx >= steps.length - 1 || isCheckpointPending) {
      return;
    }

    const delayMs = Math.round(1800 / speed);
    const timer = setTimeout(() => {
      setStepIdx((prev) => {
        const next = Math.min(steps.length - 1, prev + 1);
        if (next >= steps.length - 1) {
          setIsPlaying(false);
        }
        return next;
      });
      setSelectedPrediction(null);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isPlaying, stepIdx, steps.length, speed, isCheckpointPending]);

  const eliminatedSet = useMemo(
    () => new Set(state.eliminatedIndices),
    [state.eliminatedIndices]
  );

  const timelineLabels = useMemo(
    () => steps.map((_, idx) => (idx === 0 ? "Init" : `Iter ${idx}`)),
    [steps]
  );

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setStepIdx(0);
    setSelectedPrediction(null);
    setUnlockedSteps({ 0: true });
  }, []);

  const handleReplay = () => {
    setStepIdx(0);
    setSelectedPrediction(null);
    setUnlockedSteps({ 0: true, 1: true, 2: true, 3: true });
    setStepByStepMode(false);
    setIsPlaying(true);
  };

  const handleNext = () => {
    if (stepIdx >= steps.length - 1) return;
    setIsPlaying(false);
    setUnlockedSteps((prev) => ({ ...prev, [stepIdx + 1]: true }));
    setStepIdx((prev) => prev + 1);
    setSelectedPrediction(null);
  };

  const handlePrev = () => {
    if (stepIdx <= 0) return;
    setIsPlaying(false);
    setStepIdx((prev) => prev - 1);
    setSelectedPrediction(null);
  };

  const handlePredict = (optionIndex: number) => {
    setSelectedPrediction(optionIndex);
    setUnlockedSteps((prev) => ({ ...prev, [stepIdx + 1]: true }));
  };

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900">
      {/* Canvas Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4 dark:border-stone-800">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
            Interactive Visual Demonstration
          </span>
          <h2 className="mt-0.5 text-lg font-semibold text-stone-900 dark:text-stone-100">
            {scene.title}
          </h2>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{scene.narration}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 dark:border-indigo-500/30 dark:bg-indigo-950/60">
            <Target className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="text-xs font-medium text-indigo-900 dark:text-indigo-200">Target:</span>
            <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-300">
              {state.target}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
            <span>Inspected:</span>
            <span className="font-mono font-bold text-stone-900 dark:text-stone-100">
              {state.inspectedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Live Pointer Readout */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 dark:border-sky-800/60 dark:bg-sky-950/40">
          <span className="text-[10px] font-semibold tracking-wide text-sky-700 uppercase dark:text-sky-400">
            Low Pointer
          </span>
          <div className="font-mono text-base font-bold text-sky-950 dark:text-sky-100">
            {state.low}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 dark:border-indigo-500/30 dark:bg-indigo-950/40">
          <span className="text-[10px] font-semibold tracking-wide text-indigo-700 uppercase dark:text-indigo-400">
            Mid Pointer
          </span>
          <div className="font-mono text-base font-bold text-indigo-950 dark:text-indigo-100">
            {state.mid !== null ? `${state.mid} (val ${state.array[state.mid]})` : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2 dark:border-purple-800/60 dark:bg-purple-950/40">
          <span className="text-[10px] font-semibold tracking-wide text-purple-700 uppercase dark:text-purple-400">
            High Pointer
          </span>
          <div className="font-mono text-base font-bold text-purple-950 dark:text-purple-100">
            {state.high}
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 dark:border-stone-700 dark:bg-stone-800/80">
          <span className="text-[10px] font-semibold tracking-wide text-stone-500 uppercase dark:text-stone-400">
            Status
          </span>
          <div className="text-xs font-semibold text-stone-900 mt-1 dark:text-stone-100">
            {state.foundIndex !== null
              ? `Found at [${state.foundIndex}]`
              : state.comparison ?? "Ready to search"}
          </div>
        </div>
      </div>

      {/* Animated Array Canvas */}
      <div
        className="bg-dot-grid rounded-2xl border border-stone-200 bg-[#FAF9F6] p-5 sm:p-7 dark:border-stone-800 dark:bg-stone-950"
        role="region"
        aria-label="Binary Search Array Animation"
      >
        <div className="overflow-x-auto pb-2 pt-3">
          <div className="inline-flex min-w-full gap-2.5">
            {state.array.map((val, idx) => {
              const isFound = state.foundIndex === idx;
              const isMid = state.mid === idx;
              const isEliminated = eliminatedSet.has(idx);
              const isLow = state.low === idx;
              const isHigh = state.high === idx;

              let cellStyle =
                "border-stone-300 bg-white text-stone-900 shadow-xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100";
              if (isFound) {
                cellStyle =
                  "border-emerald-500 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200 -translate-y-2 scale-105 shadow-md dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-500/30";
              } else if (isMid) {
                cellStyle =
                  "border-indigo-700 bg-indigo-600 text-white -translate-y-2 scale-105 shadow-md dark:border-indigo-400";
              } else if (isEliminated) {
                cellStyle =
                  "border-stone-200 bg-stone-100 text-stone-400 opacity-35 scale-95 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-600";
              }

              return (
                <div
                  key={idx}
                  className="flex flex-1 flex-col items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setInspectedCellIdx(idx)}
                    aria-label={`Inspect index ${idx}, value ${val}`}
                    className={`flex h-14 min-w-[3rem] w-full cursor-pointer items-center justify-center rounded-xl border-2 font-mono text-base font-bold transition-all duration-500 ease-out hover:border-indigo-400 motion-reduce:transition-none motion-reduce:transform-none ${
                      inspectedCellIdx === idx ? "ring-2 ring-amber-400 " : ""
                    }${cellStyle}`}
                  >
                    {val}
                  </button>
                  <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                    [{idx}]
                  </span>
                  <div className="flex min-h-[20px] flex-wrap justify-center gap-1">
                    {isLow && (
                      <span className="rounded-md bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                        low
                      </span>
                    )}
                    {isMid && (
                      <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                        mid
                      </span>
                    )}
                    {isHigh && (
                      <span className="rounded-md bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-800 dark:bg-purple-950/70 dark:text-purple-300">
                        high
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Cell Inspector */}
        {inspectedCellIdx !== null && state.array[inspectedCellIdx] !== undefined && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200">
            <span>
              <strong>Inspected Cell:</strong>{" "}
              <code className="font-mono">array[{inspectedCellIdx}] = {state.array[inspectedCellIdx]}</code>{" "}
              ({state.array[inspectedCellIdx] === state.target
                ? "matches target!"
                : state.array[inspectedCellIdx] < state.target
                  ? `< ${state.target} (target is to the right)`
                  : `> ${state.target} (target is to the left)`})
            </span>
            <button
              type="button"
              onClick={() => setInspectedCellIdx(null)}
              className="font-semibold underline"
            >
              Clear
            </button>
          </div>
        )}

        {/* Final Success Banner */}
        {state.foundIndex !== null && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                Search Successful: Target {state.target} found at index{" "}
                {state.foundIndex} ({state.inspectedCount} middle elements
                inspected)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Captions & Explanation */}
      {(showCaptions || showExplanation) && (
        <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-800 dark:bg-stone-950/60">
          {showCaptions && (
            <div className="text-sm font-medium text-stone-900 dark:text-stone-100">
              <span className="mr-2 rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300">
                {current.action}
              </span>
              {current.caption}
            </div>
          )}
          {showExplanation && (
            <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              {current.explanation}
            </p>
          )}
        </div>
      )}

      {/* Prediction Checkpoint */}
      {hasCheckpoint && stepIdx < steps.length - 1 && (
        <PredictionCheckpoint
          question={current.checkpointQuestion!}
          options={current.checkpointOptions!}
          correctOptionIndex={current.correctOptionIndex}
          selectedPrediction={selectedPrediction}
          onPredict={handlePredict}
        />
      )}

      <PlaybackControls
        stepIdx={stepIdx}
        totalSteps={steps.length}
        isPlaying={isPlaying}
        isCheckpointPending={isCheckpointPending}
        speed={speed}
        stepByStepMode={stepByStepMode}
        showCaptions={showCaptions}
        showExplanation={showExplanation}
        timelineLabels={timelineLabels}
        onReset={handleReset}
        onPrev={handlePrev}
        onTogglePlay={() => {
          if (stepIdx >= steps.length - 1) setStepIdx(0);
          setIsPlaying((p) => !p);
        }}
        onNext={handleNext}
        onReplay={handleReplay}
        onSpeedChange={setSpeed}
        onToggleStepByStep={() => setStepByStepMode((p) => !p)}
        onToggleCaptions={() => setShowCaptions((p) => !p)}
        onToggleExplanation={() => setShowExplanation((p) => !p)}
        onSelectStep={(idx) => {
          setIsPlaying(false);
          setStepIdx(idx);
          setSelectedPrediction(null);
        }}
      />
    </div>
  );
}
