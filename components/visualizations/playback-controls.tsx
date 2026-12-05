"use client";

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
} from "lucide-react";

interface PredictionCheckpointProps {
  question: string;
  options: string[];
  correctOptionIndex?: number;
  selectedPrediction: number | null;
  onPredict: (index: number) => void;
}

export function PredictionCheckpoint({
  question,
  options,
  correctOptionIndex,
  selectedPrediction,
  onPredict,
}: PredictionCheckpointProps) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-700/50 dark:bg-amber-950/30">
      <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
        <HelpCircle className="h-4 w-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        <span>Prediction Checkpoint</span>
      </div>
      <p className="mt-1.5 text-sm font-medium text-stone-900 dark:text-stone-100">{question}</p>
      <div className="mt-3 flex flex-col gap-2">
        {options.map((opt, idx) => {
          const isPicked = selectedPrediction === idx;
          const isCorrect = idx === correctOptionIndex;
          let btnStyle =
            "border-stone-200 bg-white text-stone-800 hover:border-indigo-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-indigo-500/60";
          if (isPicked) {
            btnStyle = isCorrect
              ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
              : "border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200";
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onPredict(idx)}
              className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${btnStyle}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {selectedPrediction !== null && (
        <p className="mt-2.5 text-xs font-medium text-indigo-800 dark:text-indigo-300">
          {selectedPrediction === correctOptionIndex
            ? "Spot on! Click Next to watch the transition."
            : "Good guess! Click Next to see what happens."}
        </p>
      )}
    </div>
  );
}

interface PlaybackControlsProps {
  stepIdx: number;
  totalSteps: number;
  isPlaying: boolean;
  isCheckpointPending: boolean;
  speed: 0.5 | 1 | 1.5 | 2;
  stepByStepMode: boolean;
  showCaptions: boolean;
  showExplanation: boolean;
  timelineLabels: string[];
  onReset: () => void;
  onPrev: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onReplay: () => void;
  onSpeedChange: (speed: 0.5 | 1 | 1.5 | 2) => void;
  onToggleStepByStep: () => void;
  onToggleCaptions: () => void;
  onToggleExplanation: () => void;
  onSelectStep: (idx: number) => void;
}

export function PlaybackControls({
  stepIdx,
  totalSteps,
  isPlaying,
  isCheckpointPending,
  speed,
  stepByStepMode,
  showCaptions,
  showExplanation,
  timelineLabels,
  onReset,
  onPrev,
  onTogglePlay,
  onNext,
  onReplay,
  onSpeedChange,
  onToggleStepByStep,
  onToggleCaptions,
  onToggleExplanation,
  onSelectStep,
}: PlaybackControlsProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-stone-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onPrev}
            disabled={stepIdx === 0}
            aria-label="Previous step"
            className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={isCheckpointPending}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={stepIdx >= totalSteps - 1}
            aria-label="Next step"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <span>Next</span>
            <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onReplay}
            aria-label="Replay"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1 text-stone-600 dark:text-stone-400">
            <span>Speed:</span>
            <select
              value={speed}
              onChange={(e) =>
                onSpeedChange(Number(e.target.value) as 0.5 | 1 | 1.5 | 2)
              }
              className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2x</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onToggleStepByStep}
            aria-pressed={stepByStepMode}
            className={`rounded-lg border px-2.5 py-1 font-medium transition-colors ${
              stepByStepMode
                ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-950/60 dark:text-indigo-300"
                : "border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-400"
            }`}
          >
            Step-by-step: {stepByStepMode ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={onToggleCaptions}
            aria-pressed={showCaptions}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
              showCaptions
                ? "border-stone-300 bg-stone-100 text-stone-900 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
                : "border-stone-200 text-stone-500 dark:border-stone-700 dark:text-stone-400"
            }`}
          >
            <Captions className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Captions</span>
          </button>

          <button
            type="button"
            onClick={onToggleExplanation}
            aria-pressed={showExplanation}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium ${
              showExplanation
                ? "border-stone-300 bg-stone-100 text-stone-900 dark:border-stone-600 dark:bg-stone-800 dark:text-stone-100"
                : "border-stone-200 text-stone-500 dark:border-stone-700 dark:text-stone-400"
            }`}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explain</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
        <span className="text-[11px] font-semibold text-stone-500 uppercase dark:text-stone-400">
          Timeline:
        </span>
        {timelineLabels.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => onSelectStep(idx)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              idx === stepIdx
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
