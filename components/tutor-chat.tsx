"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Send, Eye, Sparkles, User, Loader2, AlertCircle } from "lucide-react";
import type { ChatMessage, RunState } from "@/lib/tutor-schema";
import { VisualizationRenderer } from "./visualizers/visualization-renderer";

interface TutorChatProps {
  run: RunState;
  isLoading: boolean;
  error: string | null;
  openingQuestion?: string;
  onSubmitMessage: (message: string) => void;
  onShowSolution: () => void;
}

function getKindBadge(kind?: ChatMessage["kind"]) {
  switch (kind) {
    case "hint":
      return (
        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
          Hint
        </span>
      );
    case "clarification":
      return (
        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          Clarification
        </span>
      );
    case "redirect":
      return (
        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          Redirect
        </span>
      );
    case "solution":
      return (
        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          Worked Solution
        </span>
      );
    case "feedback":
      return (
        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          Completed
        </span>
      );
    default:
      return null;
  }
}

export function TutorChat({
  run,
  isLoading,
  error,
  openingQuestion,
  onSubmitMessage,
  onShowSolution,
}: TutorChatProps) {
  const [input, setInput] = useState("");
  const isCompleted = run.status === "completed" || run.turnCount >= 3;
  const maxHints = run.clarificationUsed ? 1 : 2;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading || isCompleted) return;
    const value = input;
    setInput("");
    onSubmitMessage(value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && !isCompleted) {
        const value = input;
        setInput("");
        onSubmitMessage(value);
      }
    }
  };

  return (
    <section
      aria-label="AI Tutor Conversation"
      className="flex flex-col rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900"
    >
      {/* Progress Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-5 py-3.5 dark:border-stone-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Socratic Tutor
            </h2>
          </div>
        </div>

        <div
          className="flex items-center gap-3 text-xs font-medium text-stone-600 dark:text-stone-300"
          aria-label="Run progress"
        >
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 dark:bg-stone-800">
            Turn {run.turnCount}/3
          </span>
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 dark:bg-stone-800">
            Hints {run.hintCount}/{maxHints}
          </span>
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 dark:bg-stone-800">
            Clarification: {run.clarificationUsed ? "Used" : "Available"}
          </span>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex min-h-[300px] max-h-[460px] flex-col gap-4 overflow-y-auto p-5">
        {run.messages.length === 0 ? (
          openingQuestion ? (
            <div className="flex gap-3">
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                aria-hidden="true"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <div className="max-w-[85%] rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-relaxed text-stone-800 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Tutor
                  </span>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                    Opening Question
                  </span>
                </div>
                <p className="whitespace-pre-wrap">{openingQuestion}</p>
              </div>
            </div>
          ) : (
            <div className="my-auto rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-5 text-center dark:border-stone-700 dark:bg-stone-800/40">
              <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                {run.customProblem ? (
                  <>
                    Share your reasoning on{" "}
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      {run.customProblem.title}
                    </span>
                    . I&apos;ll assess your understanding and guide you with one
                    focused question at a time.
                  </>
                ) : (
                  <>
                    Start by explaining how you would locate{" "}
                    <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
                      31
                    </span>
                    . Show your boundaries and each midpoint you inspect.
                    I&apos;ll guide you if something is missing.
                  </>
                )}
              </p>
            </div>
          )
        ) : (
          run.messages.map((msg, idx) => {
            const isLearner = msg.role === "learner";
            return (
              <div
                key={idx}
                className={`flex gap-3 ${
                  isLearner ? "flex-row-reverse" : "flex-row"
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    isLearner
                      ? "bg-stone-800 text-white dark:bg-indigo-600"
                      : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                  }`}
                  aria-hidden="true"
                >
                  {isLearner ? (
                    <User className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isLearner
                      ? "bg-stone-900 text-white dark:bg-indigo-600"
                      : "border border-stone-200 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-200"
                  }`}
                >
                  {!isLearner && (
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Tutor
                      </span>
                      {getKindBadge(msg.kind)}
                      {msg.isFallback && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                          Backup Guidance
                        </span>
                      )}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {!isLearner && msg.visualization && (
                    <VisualizationRenderer
                      visualization={msg.visualization}
                      autoPlay={
                        msg.kind === "solution" || msg.kind === "feedback"
                      }
                    />
                  )}
                </div>
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-indigo-400" />
            <span>Evaluating your reasoning...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-stone-100 bg-stone-50/50 p-4 rounded-b-2xl dark:border-stone-800 dark:bg-stone-950/50"
      >
        <label htmlFor="learner-explanation" className="sr-only">
          Your Binary Search explanation
        </label>
        <textarea
          id="learner-explanation"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading || isCompleted}
          placeholder={
            isCompleted
              ? "This run is complete. Start a new run to try again."
              : run.customProblem
                ? `Explain ${run.customProblem.title} step-by-step...`
                : "Explain your Binary Search steps (initial low/high, each mid & array[mid], updates, final index, count)..."
          }
          className="w-full resize-none rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500 dark:disabled:bg-stone-800 dark:disabled:text-stone-500"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onShowSolution}
            disabled={isLoading || isCompleted}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Show Solution</span>
          </button>

          <button
            type="submit"
            disabled={isLoading || isCompleted}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Submit</span>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
