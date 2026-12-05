"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  BookOpen,
  PlayCircle,
  Award,
  MessageSquare,
  Upload,
  Code2,
  ArrowLeft,
} from "lucide-react";
import { createInitialRunState } from "@/lib/run-state";
import type { RunState } from "@/lib/tutor-schema";
import type { Lesson } from "@/types/visualmind";
import { WelcomeScreen } from "@/components/landing/welcome-screen";
import { ThemeToggle } from "@/components/theme-toggle";

const VisualSceneRenderer = dynamic(
  () =>
    import("@/lib/renderers/registry").then((m) => ({
      default: function VisualSceneWrapper({
        scene,
      }: {
        scene: Lesson["scenes"][number];
      }) {
        return <>{m.renderVisualScene(scene)}</>;
      },
    })),
  {
    loading: () => (
      <div className="h-72 animate-pulse rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900" />
    ),
  }
);

const UploadStep = dynamic(
  () => import("@/components/upload/upload-step").then((m) => m.UploadStep),
  {
    loading: () => (
      <div className="mx-auto max-w-3xl p-8">
        <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900" />
      </div>
    ),
  }
);

const ConceptSelection = dynamic(
  () =>
    import("@/components/concepts/concept-selection").then(
      (m) => m.ConceptSelection
    ),
  {
    loading: () => (
      <div className="mx-auto max-w-4xl p-8">
        <div className="h-56 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900" />
      </div>
    ),
  }
);

const ProblemCard = dynamic(() =>
  import("@/components/problem-card").then((m) => m.ProblemCard)
);
const McqPractice = dynamic(() =>
  import("@/components/practice/mcq-practice").then((m) => m.McqPractice)
);
const CodingLab = dynamic(() =>
  import("@/components/coding/coding-lab").then((m) => m.CodingLab)
);
const TutorChat = dynamic(() =>
  import("@/components/tutor-chat").then((m) => m.TutorChat)
);
const RunSummary = dynamic(() =>
  import("@/components/run-summary").then((m) => m.RunSummary)
);

type JourneyStage = "welcome" | "upload" | "concepts" | "workspace";
type WorkspaceTab = "visual" | "overview" | "practice" | "coding" | "summary";

export function VisualMindWorkspace() {
  const [stage, setStage] = useState<JourneyStage>("welcome");
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("visual");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [extractedPreview, setExtractedPreview] = useState<string | null>(null);

  const [run, setRun] = useState<RunState>(() => createInitialRunState());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visualPromptReason, setVisualPromptReason] = useState<string | null>(
    null
  );
  const runCounterRef = useRef(1);
  const abortControllerRef = useRef<AbortController | null>(null);
  const SESSION_KEY = "visualmind_session_v1";

  // Recover active session on browser refresh without re-running AI calls
  useEffect(() => {
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (cancelled) return;
      try {
        const saved = window.sessionStorage.getItem(SESSION_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as {
            stage?: JourneyStage;
            workspaceTab?: WorkspaceTab;
            lesson?: Lesson | null;
            extractedPreview?: string | null;
            run?: RunState;
          };
          if (parsed.lesson && parsed.stage && parsed.stage !== "welcome") {
            setLesson(parsed.lesson);
            setStage(parsed.stage);
            if (parsed.workspaceTab) setWorkspaceTab(parsed.workspaceTab);
            if (parsed.extractedPreview !== undefined) {
              setExtractedPreview(parsed.extractedPreview);
            }
            if (parsed.run) setRun(parsed.run);
          }
        }
      } catch {
        // Ignore corrupt sessionStorage
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      if (stage === "welcome" || !lesson) {
        window.sessionStorage.removeItem(SESSION_KEY);
      } else {
        window.sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            stage,
            workspaceTab,
            lesson,
            extractedPreview,
            run,
          })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [stage, workspaceTab, lesson, extractedPreview, run]);

  const nextRunId = () => {
    runCounterRef.current += 1;
    return `run_${runCounterRef.current}`;
  };

  const sendTurn = async (
    message: string,
    action: "submit" | "show_solution"
  ) => {
    if (isLoading || run.status === "completed") return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run, message, action }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Unable to process your submission.");
        return;
      }

      setRun(data.run);
      if (data.socraticMeta?.shouldTriggerVisualization) {
        setVisualPromptReason(
          data.socraticMeta.visualizationReason ??
            "Watch the visual demonstration to see this concept in action."
        );
      } else {
        setVisualPromptReason(null);
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("Network error while contacting the tutor. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartNewRun = () => {
    abortControllerRef.current?.abort();
    const fresh = createInitialRunState(nextRunId());
    fresh.customProblem = lesson?.practiceProblem ?? null;
    fresh.knowledgeGraph = lesson?.knowledgeGraph ?? null;
    setRun(fresh);
    setVisualPromptReason(null);
    setError(null);
    setIsLoading(false);
  };

  const handleExploreDemo = async () => {
    const { BINARY_SEARCH_LESSON } = await import(
      "@/lib/lessons/binary-search-lesson"
    );
    setLesson(BINARY_SEARCH_LESSON);
    setRun(createInitialRunState(nextRunId()));
    setWorkspaceTab("visual");
    setStage("workspace");
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-xs font-semibold focus:text-white focus:shadow-md"
      >
        Skip to main content
      </a>
      {/* Editorial Header */}
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 backdrop-blur-xs dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setStage("welcome")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-stone-900 dark:text-stone-100">
                VISUALMIND AI
              </div>
              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                Don&apos;t just read it. Watch it happen.
              </div>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {stage === "workspace" && lesson && (
              <button
                type="button"
                onClick={() => setStage("concepts")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Concepts</span>
              </button>
            )}
            {stage !== "welcome" && (
              <button
                type="button"
                onClick={() => setStage("upload")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Notes</span>
              </button>
            )}
            <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
              {stage === "welcome" || stage === "upload" || !lesson
                ? "Universal Visual Studio"
                : lesson.title}
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Journey Stages */}
      {stage === "welcome" && (
        <WelcomeScreen
          onStartLearning={() => setStage("upload")}
          onExploreDemo={() => void handleExploreDemo()}
        />
      )}

      {stage === "upload" && (
        <UploadStep
          onBack={() => setStage("welcome")}
          onLessonReady={(generatedLesson, preview) => {
            setLesson(generatedLesson);
            setExtractedPreview(preview);
            const fresh = createInitialRunState(nextRunId());
            fresh.customProblem = generatedLesson.practiceProblem ?? null;
            fresh.knowledgeGraph = generatedLesson.knowledgeGraph ?? null;
            setRun(fresh);
            setVisualPromptReason(null);
            setStage("concepts");
          }}
        />
      )}

      {stage === "concepts" && lesson && (
        <ConceptSelection
          lesson={lesson}
          extractedPreview={extractedPreview}
          onBack={() => setStage("upload")}
          onSelectConcept={() => {
            setWorkspaceTab("visual");
            setStage("workspace");
          }}
        />
      )}

      {stage === "workspace" && lesson && (
        <main id="main-content" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {/* Learning Navigation */}
          <nav
            aria-label="Lesson sections"
            className="mb-6 flex flex-wrap items-center justify-between gap-3"
          >
            <div
              role="tablist"
              aria-label="Workspace sections"
              className="flex flex-wrap items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-1 shadow-xs dark:border-stone-800 dark:bg-stone-900"
            >
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "visual"}
                onClick={() => setWorkspaceTab("visual")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  workspaceTab === "visual"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>Visual Lesson</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "overview"}
                onClick={() => setWorkspaceTab("overview")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  workspaceTab === "overview"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Concept Overview</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "practice"}
                onClick={() => setWorkspaceTab("practice")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  workspaceTab === "practice"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Practice</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "coding"}
                onClick={() => setWorkspaceTab("coding")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  workspaceTab === "coding"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Coding Lab</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "summary"}
                onClick={() => setWorkspaceTab("summary")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  workspaceTab === "summary"
                    ? "bg-indigo-600 text-white"
                    : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>Understanding Summary</span>
              </button>
            </div>
          </nav>

          {/* Main Visual Canvas (majority width) + Socratic Tutor */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7 xl:col-span-8">
              {workspaceTab === "visual" && lesson.scenes[0] && (
                <VisualSceneRenderer scene={lesson.scenes[0]} />
              )}

              {workspaceTab === "overview" && (
                <div className="space-y-5">
                  <section
                    aria-label="Deep Concept Explanations"
                    className="space-y-4"
                  >
                    {lesson.concepts.map((concept) => (
                      <article
                        key={concept.id}
                        className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                            {concept.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {concept.sourceLocation && (
                              <span className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-medium text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                                {concept.sourceLocation}
                              </span>
                            )}
                            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                              {concept.estimatedTime}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-stone-600 dark:text-stone-300">
                          {concept.description}
                        </p>
                        {concept.deepExplanation && (
                          <div className="mt-3 rounded-xl border border-stone-100 bg-stone-50 p-4 text-sm leading-relaxed text-stone-800 whitespace-pre-wrap dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-200">
                            {concept.deepExplanation}
                          </div>
                        )}
                        {concept.sourceEvidence.length > 0 && (
                          <ul className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-600 dark:border-stone-800 dark:text-stone-400">
                            {concept.sourceEvidence.map((ev, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-indigo-500 dark:text-indigo-400">•</span>
                                <span>{ev}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </section>

                  <ProblemCard
                    traceValidated={Boolean(run.traceValidated)}
                    customProblem={run.customProblem}
                  />
                </div>
              )}

              {workspaceTab === "coding" && (
                <CodingLab
                  key={lesson.id}
                  problems={lesson.codingProblems ?? []}
                />
              )}

              {workspaceTab === "practice" && (
                <div className="space-y-5">
                  <McqPractice
                    key={`mcq-${lesson.id}`}
                    initialMcqs={lesson.practiceMcqs ?? []}
                    topicTitle={lesson.title}
                    notesContext={
                      extractedPreview ??
                      lesson.concepts
                        .map((c) => `${c.title}: ${c.description} ${c.sourceEvidence.join(" ")}`)
                        .join("\n")
                    }
                  />
                  <ProblemCard
                    traceValidated={Boolean(run.traceValidated)}
                    customProblem={run.customProblem}
                  />
                </div>
              )}

              {workspaceTab === "coding" && (
                <CodingLab
                  key={`coding-${lesson.id}`}
                  problems={lesson.codingProblems ?? []}
                />
              )}

              {workspaceTab === "summary" && (
                <div className="space-y-4">
                  {run.status === "completed" ? (
                    <RunSummary run={run} onStartNewRun={handleStartNewRun} />
                  ) : (
                    <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
                      <Award className="mx-auto mb-3 h-8 w-8 text-indigo-400" />
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Complete a Practice Run to Unlock Your Summary
                      </h3>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                        Explain your Binary Search trace to the AI Tutor on the
                        right (or click Show Solution) to receive your
                        understanding label and next step.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tutor Area */}
            <aside
              aria-label="Socratic AI Tutor"
              className="flex flex-col gap-5 lg:col-span-5 xl:col-span-4"
            >
              {visualPromptReason && workspaceTab !== "visual" && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-950 dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-100">
                  <span>{visualPromptReason}</span>
                  <button
                    type="button"
                    onClick={() => setWorkspaceTab("visual")}
                    className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
                  >
                    Watch Visual
                  </button>
                </div>
              )}
              <TutorChat
                run={run}
                isLoading={isLoading}
                error={error}
                openingQuestion={lesson.openingQuestion}
                onSubmitMessage={(msg) => sendTurn(msg, "submit")}
                onShowSolution={() => sendTurn("", "show_solution")}
              />
              {workspaceTab !== "summary" && (
                <RunSummary run={run} onStartNewRun={handleStartNewRun} />
              )}
            </aside>
          </div>
        </main>
      )}
    </div>
  );
}
