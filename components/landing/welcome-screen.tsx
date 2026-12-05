"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Play, Sparkles, Upload, Layers, CheckCircle2 } from "lucide-react";

interface WelcomeScreenProps {
  onStartLearning: () => void;
  onExploreDemo: () => void;
}

const PREVIEW_STEPS = [
  {
    stage: "1. Upload Notes",
    title: "Any Subject or Document",
    detail: "PDF, DOCX, PPTX, TXT, or images",
    blocks: ["Lecture Notes", "Key Definitions", "Examples"],
    activeIdx: 0,
  },
  {
    stage: "2. Watch It Happen",
    title: "Interactive Visual Lesson",
    detail: "Step-by-step animations & checkpoints",
    blocks: ["Concept A", "Transition →", "Outcome"],
    activeIdx: 1,
  },
  {
    stage: "3. Master It",
    title: "MCQs & Socratic Tutor",
    detail: "Guided reasoning without answer-dumping",
    blocks: ["Predict", "Practise", "Understand"],
    activeIdx: 2,
  },
];

export function WelcomeScreen({
  onStartLearning,
  onExploreDemo,
}: WelcomeScreenProps) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PREVIEW_STEPS.length);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

  const current = PREVIEW_STEPS[stepIdx];

  return (
    <div className="bg-dot-grid min-h-[calc(100vh-61px)]">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-4 py-1.5 text-xs font-medium text-indigo-700 shadow-xs dark:border-indigo-500/30 dark:bg-stone-900 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>VISUALMIND AI — Don&apos;t just read it. Watch it happen.</span>
        </div>

        <h1 className="mt-7 max-w-3xl text-4xl font-semibold tracking-tight text-stone-900 sm:text-6xl sm:leading-[1.08] dark:text-stone-50">
          Your notes. Reimagined as experiences.
        </h1>

        <p className="mt-5 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg dark:text-stone-300">
          Upload what you&apos;re learning. Watch AI turn it into interactive
          visual lessons, checkpoints, and Socratic practice.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={onStartLearning}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span>Start Learning</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onExploreDemo}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-6 py-3 text-sm font-semibold text-stone-800 shadow-xs transition-all hover:-translate-y-0.5 hover:border-stone-300 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:border-stone-600 dark:hover:bg-stone-800 dark:focus-visible:outline-stone-100"
          >
            <Play className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>Explore a Demo</span>
          </button>
        </div>

        {/* Universal Animated Experience Preview */}
        <div
          aria-label="How VISUALMIND AI works"
          className="mt-14 w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200/90 bg-white text-left shadow-md ring-1 ring-stone-950/5 dark:border-stone-800 dark:bg-stone-900 dark:ring-white/5"
        >
          <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/80 px-4 py-2.5 dark:border-stone-800 dark:bg-stone-950/60">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-stone-300 dark:bg-stone-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-stone-300 dark:bg-stone-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-stone-300 dark:bg-stone-700" />
            </div>
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Interactive Studio Pipeline
            </span>
            <span className="w-10" />
          </div>

          <div className="p-6">
            <div className="mb-4 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                {stepIdx === 0 && <Upload className="h-3.5 w-3.5" />}
                {stepIdx === 1 && <Layers className="h-3.5 w-3.5" />}
                {stepIdx === 2 && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>{current.stage}</span>
              </span>
              <span className="text-stone-500 dark:text-stone-400">{current.detail}</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {current.blocks.map((label, idx) => {
                const isActive = idx === current.activeIdx;
                return (
                  <div
                    key={label}
                    className={`rounded-xl border px-3 py-4 text-center text-xs font-semibold transition-all duration-500 motion-reduce:transition-none ${
                      isActive
                        ? "border-indigo-600 bg-indigo-600 text-white -translate-y-1 shadow-md"
                        : "border-stone-200 bg-stone-50/70 text-stone-700 dark:border-stone-700 dark:bg-stone-800/70 dark:text-stone-300"
                    }`}
                  >
                    {label}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
