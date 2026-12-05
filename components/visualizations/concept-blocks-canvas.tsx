"use client";

import { useEffect, useState } from "react";
import { Lock, Sparkles, ArrowRight, Code2 } from "lucide-react";
import type { VisualBlockItem, VisualScene } from "@/types/visualmind";
import {
  PlaybackControls,
  PredictionCheckpoint,
} from "@/components/visualizations/playback-controls";

interface ConceptBlocksCanvasProps {
  scene: VisualScene;
}

function getToneClasses(tone?: "neutral" | "indigo" | "amber" | "emerald") {
  switch (tone) {
    case "indigo":
      return "border-indigo-200 bg-indigo-50/40 dark:border-indigo-500/30 dark:bg-indigo-950/30";
    case "amber":
      return "border-amber-300 bg-amber-50/60 dark:border-amber-600/40 dark:bg-amber-950/30";
    case "emerald":
      return "border-emerald-200 bg-emerald-50/40 dark:border-emerald-700/40 dark:bg-emerald-950/30";
    default:
      return "border-stone-300 bg-white dark:border-stone-700 dark:bg-stone-900";
  }
}

function getBlockStyle(state: VisualBlockItem["state"]) {
  if (state === "highlight") {
    return "border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200 -translate-y-0.5 shadow-sm dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-500/30";
  }
  if (state === "active") {
    return "border-indigo-600 bg-indigo-600 text-white -translate-y-0.5 shadow-md";
  }
  if (state === "immutable") {
    return "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-600/50 dark:bg-amber-950/50 dark:text-amber-200";
  }
  if (state === "dimmed") {
    return "border-stone-200 bg-stone-100 text-stone-400 opacity-50 dark:border-stone-800 dark:bg-stone-800/60 dark:text-stone-500";
  }
  return "border-stone-300 bg-white text-stone-900 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100";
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
    <div className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900">
      <div className="border-b border-stone-100 pb-4 dark:border-stone-800">
        <span className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
          Interactive Visual Concept
        </span>
        <h2 className="mt-0.5 text-lg font-semibold text-stone-900 dark:text-stone-100">
          {scene.title}
        </h2>
        <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{scene.narration}</p>
      </div>

      {/* Concrete Example Code / Scenario */}
      {vs.exampleCode && (
        <div className="rounded-xl border border-stone-200 bg-stone-900 p-3.5 text-stone-100 dark:border-stone-800">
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
      <div className="bg-dot-grid rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4 sm:p-6 dark:border-stone-800 dark:bg-stone-950">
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
                  <div className="border-b border-stone-200/70 pb-2 dark:border-stone-700/70">
                    <div className="text-xs font-bold tracking-wide text-stone-900 uppercase dark:text-stone-100">
                      {container.title}
                    </div>
                    {container.subtitle && (
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">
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
                            <div className="text-[11px] font-bold tracking-wide text-stone-900 uppercase dark:text-stone-100">
                              {sub.title}
                            </div>
                            {sub.subtitle && (
                              <div className="text-[10px] text-stone-600 dark:text-stone-400">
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
              <div className="flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white/90 p-3 dark:border-stone-800 dark:bg-stone-900/90">
                <span className="mr-1 self-center text-[10px] font-semibold tracking-wide text-stone-500 uppercase dark:text-stone-400">
                  References:
                </span>
                {pointers.map((ptr, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[11px] text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-200"
                  >
                    <span className="font-bold">{ptr.from}</span>
                    <ArrowRight className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                    {ptr.label && (
                      <span className="font-sans text-[10px] text-indigo-700 dark:text-indigo-300">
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
          <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-200">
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
          <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/50 dark:text-indigo-200">
            {vs.comparison}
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
        timelineLabels={steps.map((_, idx) => `Step ${idx + 1}`)}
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
          setInspectedItem(null);
        }}
      />
    </div>
  );
}
