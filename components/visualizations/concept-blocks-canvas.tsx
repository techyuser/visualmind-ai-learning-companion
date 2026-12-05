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
  Lock,
  Sparkles,
  ArrowRight,
  Code2,
} from "lucide-react";
import type { VisualBlockItem, VisualScene } from "@/types/visualmind";

interface ConceptBlocksCanvasProps {
  scene: VisualScene;
}

function getToneClasses(tone?: "neutral" | "indigo" | "amber" | "emerald") {
  switch (tone) {
    case "indigo":
      return "border-indigo-200 bg-indigo-50/40";
    case "amber":
      return "border-amber-300 bg-amber-50/60";
    case "emerald":
      return "border-emerald-200 bg-emerald-50/40";
    default:
      return "border-stone-300 bg-white";
  }
}

function getBlockStyle(state: VisualBlockItem["state"]) {
  if (state === "highlight") {
    return "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200 -translate-y-0.5 shadow-sm";
  }
  if (state === "active") {
    return "border-indigo-600 bg-indigo-600 text-white -translate-y-0.5 shadow-md";
  }
  if (state === "immutable") {
    return "border-amber-300 bg-amber-50 text-amber-950";
  }
  if (state === "dimmed") {
    return "border-stone-200 bg-stone-100 text-stone-400 opacity-50";
  }
  return "border-stone-300 bg-white text-stone-900";
}

export function ConceptBlocksCanvas({ scene }: ConceptBlocksCanvasProps) {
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
  const [inspectedItem, setInspectedItem] = useState<VisualBlockItem | null>(
    null
  );
  const [unlockedSteps, setUnlockedSteps] = useState<Record<number, boolean>>({
    0: true,
  });

  const current = steps[stepIdx] ?? steps[0];
  const vs = current.visualState;
  const blocks = vs.blocks ?? [];
  const containers = vs.containers ?? [];
  const pointers = vs.pointers ?? [];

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
      setInspectedItem(null);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isPlaying, stepIdx, steps.length, speed, isCheckpointPending]);

  const handleReset = () => {
    setIsPlaying(false);
    setStepIdx(0);
    setSelectedPrediction(null);
    setInspectedItem(null);
    setUnlockedSteps({ 0: true });
  };

  const handleReplay = () => {
    setStepIdx(0);
    setSelectedPrediction(null);
    setInspectedItem(null);
    const allUnlocked: Record<number, boolean> = {};
    steps.forEach((_, i) => {
      allUnlocked[i] = true;
    });
    setUnlockedSteps(allUnlocked);
    setStepByStepMode(false);
    setIsPlaying(true);
  };

  const handleNext = () => {
    if (stepIdx >= steps.length - 1) return;
    setIsPlaying(false);
    setUnlockedSteps((prev) => ({ ...prev, [stepIdx + 1]: true }));
    setStepIdx((prev) => prev + 1);
    setSelectedPrediction(null);
    setInspectedItem(null);
  };

  const handlePrev = () => {
    if (stepIdx <= 0) return;
    setIsPlaying(false);
    setStepIdx((prev) => prev - 1);
    setSelectedPrediction(null);
    setInspectedItem(null);
  };

  const handlePredict = (optionIndex: number) => {
    setSelectedPrediction(optionIndex);
    setUnlockedSteps((prev) => ({ ...prev, [stepIdx + 1]: true }));
  };

  const renderBlockButton = (blk: VisualBlockItem, key: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setInspectedItem(blk)}
      className={`flex cursor-pointer flex-col justify-between rounded-xl border-2 p-3 text-left transition-all duration-500 ease-out hover:border-indigo-400 motion-reduce:transition-none ${
        inspectedItem === blk ? "ring-2 ring-indigo-300 " : ""
      }${getBlockStyle(blk.state)}`}
    >
      <div className="flex w-full items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide opacity-80">
        <span>{blk.label}</span>
        {blk.state === "immutable" && (
          <Lock className="h-3 w-3 shrink-0" aria-label="Immutable" />
        )}
        {blk.state === "highlight" && (
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
        )}
      </div>
      <div className="mt-1.5 font-mono text-xs font-bold break-words">
        {blk.value}
      </div>
    </button>
  );

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="border-b border-stone-100 pb-4">
        <span className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase">
          Interactive Visual Concept
        </span>
        <h2 className="mt-0.5 text-lg font-semibold text-stone-900">
          {scene.title}
        </h2>
        <p className="mt-0.5 text-xs text-stone-500">{scene.narration}</p>
      </div>

      {/* Concrete Example Code / Scenario */}
      {vs.exampleCode && (
        <div className="rounded-xl border border-stone-200 bg-stone-900 p-3.5 text-stone-100">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
            <Code2 className="h-3.5 w-3.5 text-indigo-400" />
            <span>Concrete Example</span>
          </div>
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300">
            {vs.exampleCode}
          </pre>
        </div>
      )}

      {/* Animated Stage (Nested Containers + Pointers OR Flat Blocks) */}
      <div className="bg-dot-grid rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4 sm:p-6">
        {containers.length > 0 ? (
          <div className="space-y-4">
            <div
              className={`grid grid-cols-1 gap-4 ${
                containers.length >= 2 ? "md:grid-cols-2" : ""
              }`}
            >
              {containers.map((container) => (
                <div
                  key={container.id}
                  className={`flex flex-col gap-3 rounded-2xl border-2 p-4 shadow-xs transition-all duration-300 ${getToneClasses(
                    container.tone
                  )}`}
                >
                  <div className="border-b border-stone-200/70 pb-2">
                    <div className="text-xs font-bold tracking-wide text-stone-900 uppercase">
                      {container.title}
                    </div>
                    {container.subtitle && (
                      <div className="text-[11px] text-stone-500">
                        {container.subtitle}
                      </div>
                    )}
                  </div>

                  {/* Nested Sub-Containers (e.g. SCP inside Heap) */}
                  {container.nested && container.nested.length > 0 && (
                    <div className="space-y-3">
                      {container.nested.map((sub) => (
                        <div
                          key={sub.id}
                          className={`rounded-xl border-2 border-dashed p-3.5 ${getToneClasses(
                            sub.tone ?? "amber"
                          )}`}
                        >
                          <div className="mb-2">
                            <div className="text-[11px] font-bold tracking-wide text-stone-900 uppercase">
                              {sub.title}
                            </div>
                            {sub.subtitle && (
                              <div className="text-[10px] text-stone-600">
                                {sub.subtitle}
                              </div>
                            )}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {sub.items.map((item, idx) =>
                              renderBlockButton(item, `${sub.id}-${idx}`)
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Outer Container Items (e.g. Outside SCP in Heap, or Stack variables) */}
                  {container.items.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {container.items.map((item, idx) =>
                        renderBlockButton(item, `${container.id}-${idx}`)
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Reference Pointers / Arrows */}
            {pointers.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white/90 p-3">
                <span className="mr-1 self-center text-[10px] font-semibold tracking-wide text-stone-500 uppercase">
                  References:
                </span>
                {pointers.map((ptr, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] text-indigo-950"
                  >
                    <span className="font-bold">{ptr.from}</span>
                    <ArrowRight className="h-3 w-3 text-indigo-600" />
                    {ptr.label && (
                      <span className="font-sans text-[10px] text-indigo-700">
                        ({ptr.label})
                      </span>
                    )}
                    <span className="font-semibold">{ptr.to}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {blocks.map((blk, idx) =>
              renderBlockButton(blk, `${blk.label}-${idx}`)
            )}
          </div>
        )}

        {inspectedItem && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-950">
            <span>
              <strong>Selected:</strong> {inspectedItem.label} ={" "}
              <code className="font-mono">{inspectedItem.value}</code> (state:{" "}
              {inspectedItem.state})
            </span>
            <button
              type="button"
              onClick={() => setInspectedItem(null)}
              className="font-semibold underline"
            >
              Clear
            </button>
          </div>
        )}

        {vs.comparison && (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900">
            {vs.comparison}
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
                ? "Spot on! Click Next to watch the transition."
                : "Good guess! Click Next to see what happens."}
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
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handlePrev}
            disabled={stepIdx === 0}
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
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
          >
            <span>Next</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>
        </div>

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
            className={`rounded-lg border px-2.5 py-1 font-medium ${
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

      {/* Timeline */}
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
              setInspectedItem(null);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              idx === stepIdx
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            Step {idx + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
