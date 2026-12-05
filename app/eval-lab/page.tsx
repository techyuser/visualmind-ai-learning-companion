"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FlaskConical,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import {
  EVAL_SUBJECT_SUITES,
  type SubjectEvalResult,
} from "@/lib/ai/eval-benchmark";
import { ThemeToggle } from "@/components/theme-toggle";

export default function EvalLabPage() {
  const [results, setResults] = useState<SubjectEvalResult[]>([]);
  const [averageScore, setAverageScore] = useState<number | null>(null);
  const [devToken, setDevToken] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runEvaluation = async (suiteId?: string) => {
    if (isRunning) return;
    setIsRunning(true);
    setError(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (devToken.trim()) {
        headers["x-eval-token"] = devToken.trim();
      }
      const res = await fetch("/api/eval-lab", {
        method: "POST",
        headers,
        body: JSON.stringify(suiteId ? { suiteId } : {}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Evaluation failed.");
        return;
      }

      if (suiteId) {
        setResults((prev) => {
          const filtered = prev.filter((r) => r.suiteId !== suiteId);
          return [...filtered, ...data.results];
        });
      } else {
        setResults(data.results);
        setAverageScore(data.averageScore);
      }
    } catch {
      setError("Network error while running evaluation suite.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <header className="border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-white dark:bg-stone-800">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-stone-900 dark:text-stone-100">
                VISUALMIND AI — Developer Evaluation Lab
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Internal 9-subject Socratic benchmark across 6 quality
                dimensions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="eval-dev-token" className="sr-only">
              Developer Token
            </label>
            <input
              id="eval-dev-token"
              type="password"
              value={devToken}
              onChange={(e) => setDevToken(e.target.value)}
              placeholder="Developer token (prod)"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500"
            />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Learner App</span>
            </Link>
            <ThemeToggle />
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void runEvaluation()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Running 9 Suites...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Run All 9 Subject Suites</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {averageScore !== null && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 dark:border-indigo-500/30 dark:bg-indigo-950/40">
            <div>
              <span className="text-xs font-semibold text-indigo-700 uppercase dark:text-indigo-300">
                Live Benchmark Result
              </span>
              <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                Average Rubric Score: {averageScore}/100
              </h2>
            </div>
            <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 shadow-xs dark:bg-stone-900 dark:text-stone-200">
              {results.length} / {EVAL_SUBJECT_SUITES.length} Suites Evaluated
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {EVAL_SUBJECT_SUITES.map((suite) => {
            const res = results.find((r) => r.suiteId === suite.id);
            return (
              <article
                key={suite.id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      {suite.subject}
                    </span>
                    {res && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          res.overallScore >= 85
                            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {res.overallScore}/100
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {suite.topic}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    Misconception probe: &ldquo;{suite.learnerResponse}&rdquo;
                  </p>

                  {res && (
                    <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 dark:border-stone-800">
                      <div className="rounded-lg bg-stone-50 p-2.5 text-xs text-stone-800 dark:bg-stone-950/60 dark:text-stone-200">
                        <strong>Tutor:</strong> {res.tutorOutput}
                      </div>
                      <ul className="space-y-1">
                        {res.dimensions.map((d) => (
                          <li
                            key={d.dimension}
                            className="flex items-center justify-between text-[11px]"
                          >
                            <span className="flex items-center gap-1 text-stone-700 dark:text-stone-300">
                              {d.passed ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
                              )}
                              {d.dimension}
                            </span>
                            <span className="font-mono text-stone-500 dark:text-stone-400">
                              {d.score}%
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runEvaluation(suite.id)}
                  className="mt-4 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                >
                  {res ? "Re-run Suite" : "Run Suite"}
                </button>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
