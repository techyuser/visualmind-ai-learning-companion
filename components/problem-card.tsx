"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Target,
  CheckCircle2,
  BookOpen,
} from "lucide-react";
import { CONCEPT_CARD } from "@/lib/concept-card";
import type { CustomProblem } from "@/lib/tutor-schema";

interface ProblemCardProps {
  traceValidated: boolean;
  customProblem?: CustomProblem | null;
}

export function ProblemCard({
  traceValidated,
  customProblem,
}: ProblemCardProps) {
  const [showNotes, setShowNotes] = useState(Boolean(customProblem));

  const title = customProblem?.title ?? "Practice Problem: Binary Search";
  const objective = customProblem?.objective ?? CONCEPT_CARD.objective;
  const notes = customProblem?.notes ?? CONCEPT_CARD.notes;
  const array = customProblem ? customProblem.array : CONCEPT_CARD.problem.array;
  const target = customProblem
    ? customProblem.target
    : CONCEPT_CARD.problem.target;
  const requiredElements =
    customProblem?.requiredElements ?? CONCEPT_CARD.problem.requiredElements;

  return (
    <section
      aria-label="Practice Problem and Concept Card"
      className="flex flex-col gap-5"
    >
      {/* Learning Objective */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-700 uppercase dark:text-indigo-400">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Learning Objective</span>
        </div>
        <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">{objective}</p>

        <button
          type="button"
          onClick={() => setShowNotes((prev) => !prev)}
          aria-expanded={showNotes}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
        >
          <span>{showNotes ? "Hide concept notes" : "Show concept notes"}</span>
          {showNotes ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {showNotes && (
          <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-3 text-xs leading-relaxed text-stone-600 dark:border-stone-800 dark:text-stone-300">
            {notes.map((note, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="text-indigo-500 dark:text-indigo-400" aria-hidden="true">
                  •
                </span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Practice Problem */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">{title}</h2>
            {!customProblem && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Sorted array (0-indexed, distinct elements)
              </p>
            )}
          </div>
          {target !== undefined && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 dark:border-indigo-500/30 dark:bg-indigo-950/50">
              <Target className="h-4 w-4 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
              <span className="text-xs font-medium text-indigo-900 dark:text-indigo-200">
                Target:
              </span>
              <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-300">
                {target}
              </span>
            </div>
          )}
        </div>

        {/* Array Cells */}
        {array && array.length > 0 && (
          <div
            className="overflow-x-auto pb-2"
            role="region"
            aria-label="Practice array values and indices"
          >
            <div className="inline-flex min-w-full gap-2">
              {array.map((val, idx) => {
                const isTarget =
                  traceValidated && target !== undefined && val === target;
                return (
                  <div
                    key={idx}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <div
                      className={`flex h-12 min-w-[2.75rem] w-full items-center justify-center rounded-xl border font-mono text-sm font-semibold transition-colors ${
                        isTarget
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30"
                          : "border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                      }`}
                    >
                      {val}
                    </div>
                    <span className="font-mono text-[11px] text-stone-400 dark:text-stone-500">
                      [{idx}]
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* What you'll practise */}
        <div className="mt-4 border-t border-stone-100 pt-4 dark:border-stone-800">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase dark:text-stone-400">
            What you&apos;ll practise
          </h3>
          <ul className="space-y-1.5">
            {requiredElements.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 text-xs text-stone-700 dark:text-stone-300"
              >
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Visual Trace (only when validated on default Binary Search) */}
        {traceValidated && !customProblem && (
          <div className="mt-4 border-t border-stone-100 pt-4 dark:border-stone-800">
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-400">
              Validated Reference Trace
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500 dark:border-stone-700 dark:text-stone-400">
                    <th className="py-1.5 pr-2">Iter</th>
                    <th className="py-1.5 pr-2">Low</th>
                    <th className="py-1.5 pr-2">High</th>
                    <th className="py-1.5 pr-2">Mid</th>
                    <th className="py-1.5 pr-2">Val</th>
                    <th className="py-1.5">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-700 dark:divide-stone-800 dark:text-stone-300">
                  {CONCEPT_CARD.referenceTrace.map((step) => (
                    <tr key={step.iteration}>
                      <td className="py-1.5 pr-2">{step.iteration}</td>
                      <td className="py-1.5 pr-2">{step.low}</td>
                      <td className="py-1.5 pr-2">{step.high}</td>
                      <td className="py-1.5 pr-2 font-semibold text-indigo-700 dark:text-indigo-400">
                        {step.mid}
                      </td>
                      <td className="py-1.5 pr-2">{step.value}</td>
                      <td className="py-1.5 font-sans">{step.decision}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
