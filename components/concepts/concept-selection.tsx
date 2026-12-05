"use client";

import { Clock, Layers, ArrowRight, CheckCircle2 } from "lucide-react";
import type { Concept, Lesson } from "@/types/visualmind";

interface ConceptSelectionProps {
  lesson: Lesson;
  extractedPreview?: string | null;
  onSelectConcept: (concept: Concept) => void;
  onBack: () => void;
}

export function ConceptSelection({
  lesson,
  extractedPreview,
  onSelectConcept,
  onBack,
}: ConceptSelectionProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
            Step 2 of 2 — Select Concept
          </span>
          <h2 className="mt-1 text-2xl font-semibold text-stone-900 dark:text-stone-100">
            {lesson.title}
          </h2>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{lesson.subject}</p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
        >
          Upload Different Material
        </button>
      </div>

      {extractedPreview && (
        <div className="mb-6 rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-1 text-xs font-semibold text-stone-500 uppercase dark:text-stone-400">
            Grounded in Your Material
          </div>
          <p className="line-clamp-2 text-xs text-stone-600 dark:text-stone-300">
            {extractedPreview}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {lesson.concepts.map((concept) => (
          <article
            key={concept.id}
            className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 shadow-xs ring-1 ring-stone-950/5 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-stone-800 dark:bg-stone-900 dark:ring-white/5 dark:hover:border-indigo-500/50"
          >
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Layers className="h-3.5 w-3.5" />
                  <span>{concept.visualizationType}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{concept.estimatedTime}</span>
                </span>
                {concept.sourceLocation && (
                  <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-800/70 dark:text-stone-300">
                    Source: {concept.sourceLocation}
                  </span>
                )}
              </div>

              <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                {concept.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                {concept.description}
              </p>

              <ul className="mt-4 space-y-1.5 border-t border-stone-100 pt-4 dark:border-stone-800">
                {concept.learningObjectives.map((obj, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-stone-700 dark:text-stone-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => onSelectConcept(concept)}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <span>Launch Visual Lesson</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
