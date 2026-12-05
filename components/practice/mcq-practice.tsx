"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  ListChecks,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Award,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { PracticeMcq } from "@/types/visualmind";

interface McqPracticeProps {
  initialMcqs: PracticeMcq[];
  topicTitle: string;
  notesContext: string;
}

const MILESTONE_COUNT = 20;
const MAX_TOTAL_MCQS = 50;

export function McqPractice({
  initialMcqs,
  topicTitle,
  notesContext,
}: McqPracticeProps) {
  const [mcqs, setMcqs] = useState<PracticeMcq[]>(initialMcqs);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<
    "active" | "milestone_20" | "finished"
  >("active");
  const [isChallengerMode, setIsChallengerMode] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const current = mcqs[currentIdx];
  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  const correctCount = useMemo(
    () => mcqs.filter((q) => answers[q.id] === q.correctIndex).length,
    [mcqs, answers]
  );

  const fetchMoreMcqs = async (
    targetCount: number,
    offset: number,
    difficulty: "standard" | "challenger" = "standard"
  ) => {
    if (isLoadingMore) return false;
    setIsLoadingMore(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/mcqs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicTitle,
          notesContext,
          count: targetCount,
          offset,
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !Array.isArray(data.mcqs)) {
        setLoadError(data.error ?? "Could not load more MCQs.");
        return false;
      }
      if (difficulty === "challenger") {
        setMcqs(data.mcqs);
        setAnswers({});
        setCurrentIdx(0);
        setIsChallengerMode(true);
        setStatus("active");
      } else {
        setMcqs((prev) => [...prev, ...data.mcqs].slice(0, MAX_TOTAL_MCQS));
      }
      return true;
    } catch {
      setLoadError("Network error while generating more MCQs.");
      return false;
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleLoadUpTo20 = async () => {
    const needed = Math.max(5, MILESTONE_COUNT - mcqs.length);
    await fetchMoreMcqs(needed, mcqs.length);
  };

  const handleContinueTo50 = async () => {
    const remaining = MAX_TOTAL_MCQS - mcqs.length;
    if (remaining > 0) {
      const ok = await fetchMoreMcqs(Math.min(30, remaining), mcqs.length);
      if (!ok) return;
    }
    setStatus("active");
    setCurrentIdx(MILESTONE_COUNT);
  };

  const handleNext = () => {
    // At Question 20 (index 19), show the 20-MCQ milestone gate
    if (currentIdx === MILESTONE_COUNT - 1) {
      setStatus("milestone_20");
      return;
    }
    if (currentIdx < mcqs.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setStatus("finished");
    }
  };

  const handleRestart = () => {
    setAnswers({});
    setCurrentIdx(0);
    setStatus("active");
  };

  if (mcqs.length === 0) return null;

  return (
    <section
      aria-label="Multiple Choice Practice"
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
    >
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            MCQ Practice ({mcqs.length} / {MAX_TOTAL_MCQS} Questions)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mcqs.length < MILESTONE_COUNT && status === "active" && (
            <button
              type="button"
              onClick={() => void handleLoadUpTo20()}
              disabled={isLoadingMore}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating MCQs...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Expand to 20+ MCQs (50 max)</span>
                </>
              )}
            </button>
          )}
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            Score: {correctCount}/{answeredCount}
          </span>
        </div>
      </div>

      {loadError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {loadError}
        </div>
      )}

      {/* Milestone Gate after 20 MCQs */}
      {status === "milestone_20" && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-6 text-center dark:border-indigo-500/30 dark:bg-indigo-950/30">
          <Award className="mx-auto mb-3 h-10 w-10 text-indigo-600 dark:text-indigo-400" />
          <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            20 Questions Completed!
          </h3>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            You scored{" "}
            <strong className="text-indigo-700 dark:text-indigo-300">
              {correctCount} / {answeredCount}
            </strong>{" "}
            so far. Would you like to end practice here or continue to{" "}
            <strong>50 MCQs</strong>?
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setStatus("finished")}
              className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              End Practice &amp; View Summary
            </button>
            <button
              type="button"
              onClick={() => void handleContinueTo50()}
              disabled={isLoadingMore}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isLoadingMore ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Loading Questions 21–50...</span>
                </>
              ) : (
                <>
                  <span>Continue to 50 MCQs (+30 more)</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Finished Summary + Challenger Prompt */}
      {status === "finished" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 text-center dark:border-emerald-800/60 dark:bg-emerald-950/30">
          <Award className="mx-auto mb-3 h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            {isChallengerMode
              ? "Challenger Round Complete!"
              : "MCQ Practice Complete"}
          </h3>
          <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">
            Final Score:{" "}
            <strong className="text-emerald-800 dark:text-emerald-300">
              {correctCount} / {answeredCount}
            </strong>{" "}
            ({answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0}
            %)
          </p>

          {!isChallengerMode && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-white p-4 dark:border-indigo-500/30 dark:bg-stone-900">
              <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
                Want to test deeper mastery on <strong>{topicTitle}</strong>?
                Try a <strong>Challenger Round</strong> with harder edge-case
                questions!
              </p>
              <button
                type="button"
                onClick={() => void fetchMoreMcqs(5, mcqs.length, "challenger")}
                disabled={isLoadingMore}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Generating Challenger Questions...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Accept Challenger Round (5 Hard MCQs)</span>
                  </>
                )}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRestart}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restart MCQs</span>
          </button>
        </div>
      )}

      {/* Active Question View */}
      {status === "active" && current && (
        <div className="space-y-4">
          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>
                Question {currentIdx + 1} of {mcqs.length}
              </span>
              {currentIdx < MILESTONE_COUNT && mcqs.length >= MILESTONE_COUNT && (
                <span>20-MCQ checkpoint ahead</span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{
                  width: `${Math.round(((currentIdx + 1) / mcqs.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="rounded-xl border border-stone-200 bg-stone-50/50 p-4 dark:border-stone-800 dark:bg-stone-950/60">
            <div className="whitespace-pre-wrap text-sm font-medium leading-relaxed text-stone-900 dark:text-stone-100">
              {currentIdx + 1}. {current.question}
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {current.options.map((opt, optIdx) => {
                const picked = answers[current.id];
                const hasPicked = picked !== undefined;
                const isThisPicked = picked === optIdx;
                const isThisCorrect = optIdx === current.correctIndex;

                let btnClass =
                  "border-stone-200 bg-white text-stone-800 hover:border-indigo-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-indigo-500/60";
                if (hasPicked) {
                  if (isThisCorrect) {
                    btnClass =
                      "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:bg-emerald-950/60 dark:text-emerald-200";
                  } else if (isThisPicked) {
                    btnClass =
                      "border-red-300 bg-red-50 text-red-900 dark:border-red-700 dark:bg-red-950/50 dark:text-red-200";
                  } else {
                    btnClass =
                      "border-stone-200 bg-white text-stone-500 opacity-70 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400";
                  }
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [current.id]: optIdx,
                      }))
                    }
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${btnClass}`}
                  >
                    <span>{opt}</span>
                    {hasPicked && isThisCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {hasPicked && isThisPicked && !isThisCorrect && (
                      <XCircle className="h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>

            {answers[current.id] !== undefined && (
              <p
                className={`mt-3 text-xs leading-relaxed ${
                  answers[current.id] === current.correctIndex
                    ? "text-emerald-800 dark:text-emerald-300"
                    : "text-stone-700 dark:text-stone-300"
                }`}
              >
                <strong>
                  {answers[current.id] === current.correctIndex
                    ? "Correct:"
                    : "Explanation:"}
                </strong>{" "}
                {current.explanation}
              </p>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
              disabled={currentIdx === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-2">
              {answeredCount > 0 && (
                <button
                  type="button"
                  onClick={() => setStatus("finished")}
                  className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  End Practice
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <span>
                  {currentIdx === MILESTONE_COUNT - 1
                    ? "Finish 20-MCQ Set"
                    : currentIdx >= mcqs.length - 1
                      ? "Finish Practice"
                      : "Next Question"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
