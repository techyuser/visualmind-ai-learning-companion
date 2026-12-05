"use client";

import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RefreshCw,
  Captions,
  Info,
  HelpCircle,
  CheckCircle2,
  Target,
} from "lucide-react";
import type { VisualScene } from "@/types/visualmind";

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

  const handleReset = () => {
    setIsPlaying(false);
    setStepIdx(0);
    setSelectedPrediction(null);
    setUnlockedSteps({ 0: true });
  };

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
    <div className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
      {/* Canvas Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase">
            Interactive Visual Demonstration
          </span>
          <h2 className="mt-0.5 text-lg font-semibold text-stone-900">
            {scene.title}
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">{scene.narration}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5">
            <Target className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span className="text-xs font-medium text-indigo-900">Target:</span>
            <span className="font-mono text-sm font-bold text-indigo-700">
              {state.target}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700">
            <span>Inspected:</span>
            <span className="font-mono font-bold text-stone-900">
              {state.inspectedCount}
            </span>
          </div>
        </div>
      </div>

      {/* Live Pointer Readout */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2">
          <span className="text-[10px] font-semibold tracking-wide text-sky-700 uppercase">
            Low Pointer
          </span>
          <div className="font-mono text-base font-bold text-sky-950">
            {state.low}
          </div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2">
          <span className="text-[10px] font-semibold tracking-wide text-indigo-700 uppercase">
            Mid Pointer
          </span>
          <div className="font-mono text-base font-bold text-indigo-950">
            {state.mid !== null ? `${state.mid} (val ${state.array[state.mid]})` : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-purple-200 bg-purple-50/70 px-3 py-2">
          <span className="text-[10px] font-semibold tracking-wide text-purple-700 uppercase">
            High Pointer
          </span>
          <div className="font-mono text-base font-bold text-purple-950">
            {state.high}
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
          <span className="text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
            Status
          </span>
          <div className="text-xs font-semibold text-stone-900 mt-1">
            {state.foundIndex !== null
              ? `Found at [${state.foundIndex}]`
              : state.comparison ?? "Ready to search"}
          </div>
        </div>
      </div>

      {/* Animated Array Canvas */}
      <div
        className="bg-dot-grid rounded-2xl border border-stone-200 bg-[#FAF9F6] p-5 sm:p-7"
        role="region"
        aria-label="Binary Search Array Animation"
      >
        <div className="overflow-x-auto pb-2 pt-3">
          <div className="inline-flex min-w-full gap-2.5">
            {state.array.map((val, idx) => {
              const isFound = state.foundIndex === idx;
              const isMid = state.mid === idx;
              const isEliminated = state.eliminatedIndices.includes(idx);
              const isLow = state.low === idx;
              const isHigh = state.high === idx;

              let cellStyle =
                "border-stone-300 bg-white text-stone-900 shadow-xs";
              if (isFound) {
                cellStyle =
                  "border-emerald-500 bg-emerald-50 text-emerald-900 ring-4 ring-emerald-200 -translate-y-2 scale-105 shadow-md";
              } else if (isMid) {
                cellStyle =
                  "border-indigo-700 bg-indigo-600 text-white -translate-y-2 scale-105 shadow-md";
              } else if (isEliminated) {
                cellStyle =
                  "border-stone-200 bg-stone-100 text-stone-400 opacity-35 scale-95";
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
                  <span className="font-mono text-xs text-stone-500">
                    [{idx}]
                  </span>
                  <div className="flex min-h-[20px] flex-wrap justify-center gap-1">
                    {isLow && (
                      <span className="rounded-md bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-800">
                        low
                      </span>
                    )}
                    {isMid && (
                      <span className="rounded-md bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-800">
                        mid
                      </span>
                    )}
                    {isHigh && (
                      <span className="rounded-md bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-800">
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
          <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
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
        <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-4">
          {showCaptions && (
            <div className="text-sm font-medium text-stone-900">
              <span className="mr-2 rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                {current.action}
              </span>
              {current.caption}
            </div>
          )}
          {showExplanation && (
            <p className="text-xs leading-relaxed text-stone-600">
              {current.explanation}
            </p>
          )}
        </div>
      )}

      {/* Prediction Checkpoint */}
      {hasCheckpoint && stepIdx < steps.length - 1 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <HelpCircle className="h-4 w-4 text-amber-700" />
            <span>Prediction Checkpoint</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-stone-900">
            {current.checkpointQuestion}
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {current.checkpointOptions?.map((opt, idx) => {
              const isPicked = selectedPrediction === idx;
              const isCorrect = idx === current.correctOptionIndex;
              let btnStyle =
                "border-stone-200 bg-white text-stone-800 hover:border-indigo-300";
              if (isPicked) {
                btnStyle = isCorrect
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                  : "border-amber-400 bg-amber-100 text-amber-950";
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePredict(idx)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${btnStyle}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {selectedPrediction !== null && (
            <p className="mt-2.5 text-xs font-medium text-indigo-800">
              {selectedPrediction === current.correctOptionIndex
                ? "Spot on! Click Next Step to watch the transition."
                : "Good guess! Click Next Step to watch what actually happens."}
            </p>
          )}
        </div>
      )}

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handlePrev}
            disabled={stepIdx === 0}
            aria-label="Previous step"
            className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100 disabled:opacity-40"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (stepIdx >= steps.length - 1) setStepIdx(0);
              setIsPlaying((p) => !p);
            }}
            disabled={isCheckpointPending}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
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
            onClick={handleNext}
            disabled={stepIdx >= steps.length - 1}
            aria-label="Next step"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
          >
            <span>Next</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>
        </div>

        {/* Settings Toggles */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1 text-stone-600">
            <span>Speed:</span>
            <select
              value={speed}
              onChange={(e) =>
                setSpeed(Number(e.target.value) as 0.5 | 1 | 1.5 | 2)
              }
              className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2x</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setStepByStepMode((p) => !p)}
            aria-pressed={stepByStepMode}
            className={`rounded-lg border px-2.5 py-1 font-medium transition-colors ${
              stepByStepMode
                ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                : "border-stone-200 text-stone-600"
            }`}
          >
            Step-by-step: {stepByStepMode ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => setShowCaptions((p) => !p)}
            aria-pressed={showCaptions}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
              showCaptions
                ? "border-stone-300 bg-stone-100 text-stone-900"
                : "border-stone-200 text-stone-500"
            }`}
          >
            <Captions className="h-3.5 w-3.5" />
            <span>Captions</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExplanation((p) => !p)}
            aria-pressed={showExplanation}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
              showExplanation
                ? "border-stone-300 bg-stone-100 text-stone-900"
                : "border-stone-200 text-stone-500"
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            <span>Explain</span>
          </button>
        </div>
      </div>

      {/* Iteration Timeline */}
      <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
        <span className="text-[11px] font-semibold text-stone-500 uppercase">
          Timeline:
        </span>
        {steps.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setStepIdx(idx);
              setSelectedPrediction(null);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              idx === stepIdx
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            {idx === 0 ? "Init" : `Iter ${idx}`}
          </button>
        ))}
      </div>
    </div>
  );
}
