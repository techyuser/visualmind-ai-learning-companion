import {
  BINARY_SEARCH_SOLUTION_VISUALIZATION,
  CONCEPT_CARD,
} from "./concept-card";
import { createInitialLearnerModel } from "./ai/socratic-schema";
import type {
  ChatMessage,
  GapCode,
  GeminiAssessment,
  MessageKind,
  RunState,
  UnderstandingLabel,
  VisualizationPayload,
} from "./tutor-schema";

import { precheckLearnerInput } from "./explicit-command";

export function createInitialRunState(runId = "run_initial"): RunState {
  return {
    runId,
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: "active",
    messages: [],
    lastGap: null,
    label: null,
    summary: null,
    nextStep: null,
    evidence: [],
    traceValidated: false,
    isFallbackUsed: false,
    knowledgeGraph: null,
    learnerModel: createInitialLearnerModel(),
  };
}

export function getNextStepForGap(
  gap: GapCode | null | undefined,
  customTitle?: string | null
): string {
  if (customTitle) {
    if (gap === "NONE") {
      return `Try applying ${customTitle} to a new edge-case or counterexample to deepen your mastery.`;
    }
    return `Review the Visual Lesson for ${customTitle}, then try explaining the core steps again in a fresh run.`;
  }

  switch (gap) {
    case "MIDPOINT":
      return "Practise computing mid = floor((low + high) / 2) on 3-element and 4-element subarrays before moving to boundary updates.";
    case "BOUNDARY_UPDATE":
    case "COMPARISON_DIRECTION":
      return "Trace how low = mid + 1 and high = mid - 1 shrink the search range after each comparison, excluding mid itself.";
    case "SORTED_INPUT":
      return "Review why Binary Search requires a sorted array so that comparing array[mid] with the target safely eliminates half the elements.";
    case "TERMINATION":
      return "Trace a search where the target is absent (e.g., target = 20) to see how low > high signals termination.";
    case "FINAL_INDEX":
    case "COUNT":
    case "TRACE_INCOMPLETE":
      return "Write out each iteration as a table (low, high, mid, array[mid], decision) to track every middle element inspected.";
    case "NONE":
      return "Try tracing a search where the target is absent (for example, target = 20) using the low <= high termination condition.";
    default:
      return "Walk through the three-step Binary Search trace on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 31, noting low, high, and mid at each step.";
  }
}

/**
 * Programmatic sanity check on the learner's text when the AI marks it correct.
 * Prevents accepting an obviously contradictory trace (e.g. wrong final index or wrong mid sequence).
 */
export function hasContradictoryTrace(text: string): boolean {
  const lower = text.toLowerCase();
  // If they explicitly claim a wrong final index like "index 4" or "index 6" as the final answer
  if (/(?:final\s+index|found\s+at\s+index|at\s+index)\s*(?:is|=|:)?\s*(?!5\b)\d+/i.test(lower)) {
    // Allow if they also mention index 5 as the final index
    if (!/(?:final\s+index|found\s+at\s+index|at\s+index)\s*(?:is|=|:)?\s*5\b/i.test(lower)) {
      return true;
    }
  }
  // If they claim 6 elements inspected (sequential scan)
  if (/\b6\s+(?:middle\s+)?elements?\s+inspected\b/i.test(lower)) {
    return true;
  }
  return false;
}

export interface TransitionResult {
  nextRun: RunState;
  assistantMessage: {
    kind: MessageKind;
    content: string;
    isFallback?: boolean;
    visualization?: VisualizationPayload | null;
  };
}

function getSolutionText(run: RunState): string {
  return run.customProblem?.referenceSolutionText ?? CONCEPT_CARD.referenceSolutionText;
}

function getSolutionVisualization(run: RunState): VisualizationPayload | null {
  if (run.customProblem) {
    return run.customProblem.solutionVisualization ?? null;
  }
  return BINARY_SEARCH_SOLUTION_VISUALIZATION;
}

export function applyShowSolution(
  run: RunState,
  learnerMessage?: string
): TransitionResult {
  if (run.status === "completed" || run.turnCount >= 3) {
    throw new Error("Run is already completed or turns are exhausted.");
  }

  const nextTurn = run.turnCount + 1;
  const newMessages: ChatMessage[] = [...run.messages];
  if (learnerMessage && learnerMessage.trim().length > 0) {
    newMessages.push({ role: "learner", content: learnerMessage.trim() });
  } else {
    newMessages.push({ role: "learner", content: "Show Solution" });
  }

  const solutionContent = `Here is the worked solution:\n\n${getSolutionText(run)}`;
  const visualization = getSolutionVisualization(run);
  newMessages.push({
    role: "tutor",
    content: solutionContent,
    kind: "solution",
    visualization,
  });

  const nextStep = getNextStepForGap(
    run.lastGap ?? "TRACE_INCOMPLETE",
    run.customProblem?.title
  );
  const summary =
    "You requested the worked solution. Explore the interactive step-by-step visualization above to see how the algorithm progresses.";

  return {
    nextRun: {
      ...run,
      turnCount: nextTurn,
      status: "completed",
      messages: newMessages,
      label: "Getting Started",
      summary,
      nextStep,
      evidence: ["Worked solution requested before completing the trace independently."],
      traceValidated: true,
    },
    assistantMessage: {
      kind: "solution",
      content: solutionContent,
      visualization,
    },
  };
}

export function applyPrecheckRedirect(
  run: RunState,
  learnerMessage: string,
  precheckType: "empty" | "injection"
): TransitionResult {
  if (run.status === "completed" || run.turnCount >= 3) {
    throw new Error("Run is already completed or turns are exhausted.");
  }

  const nextTurn = run.turnCount + 1;
  const trimmed = learnerMessage.trim();
  const newMessages: ChatMessage[] = [
    ...run.messages,
    { role: "learner", content: trimmed || "(empty submission)" },
  ];

  const topicName =
    run.customProblem?.title ?? run.knowledgeGraph?.topic ?? "Binary Search";
  const redirectText =
    precheckType === "injection"
      ? `I'm here only to guide you through ${topicName}. Please share your step-by-step explanation.`
      : `It looks like your message was empty. Please share your step-by-step explanation for ${topicName}.`;

  // If this was Turn 3, end with solution and summary because no more turns remain
  if (nextTurn >= 3) {
    const finalContent = `${redirectText}\n\nSince that was your final turn, here is the worked solution:\n\n${getSolutionText(run)}`;
    const visualization = getSolutionVisualization(run);
    newMessages.push({
      role: "tutor",
      content: finalContent,
      kind: "solution",
      visualization,
    });

    return {
      nextRun: {
        ...run,
        turnCount: nextTurn,
        status: "completed",
        messages: newMessages,
        label: "Getting Started",
        summary:
          "All 3 turns were used without a complete trace. Explore the worked visualization above.",
        nextStep: getNextStepForGap(
          "TRACE_INCOMPLETE",
          run.customProblem?.title
        ),
        evidence: ["No valid trace provided within 3 turns."],
        traceValidated: true,
      },
      assistantMessage: {
        kind: "solution",
        content: finalContent,
        visualization,
      },
    };
  }

  newMessages.push({
    role: "tutor",
    content: redirectText,
    kind: "redirect",
  });

  return {
    nextRun: {
      ...run,
      turnCount: nextTurn,
      messages: newMessages,
    },
    assistantMessage: {
      kind: "redirect",
      content: redirectText,
    },
  };
}

export function applyAssessmentTransition(
  run: RunState,
  learnerMessage: string,
  assessment: GeminiAssessment,
  isFallback = false
): TransitionResult {
  if (run.status === "completed" || run.turnCount >= 3) {
    throw new Error("Run is already completed or turns are exhausted.");
  }

  const nextTurn = run.turnCount + 1;
  const trimmed = learnerMessage.trim();
  const newMessages: ChatMessage[] = [
    ...run.messages,
    { role: "learner", content: trimmed },
  ];

  // Safety check: if model says correct, verify no obvious contradiction (default Binary Search)
  let isCorrect =
    assessment.isCorrect && assessment.classification === "correct";
  if (isCorrect && !run.customProblem && hasContradictoryTrace(trimmed)) {
    isCorrect = false;
  }

  // Handle off_topic / empty / unsupported / injection from AI
  if (
    assessment.classification === "off_topic" ||
    assessment.classification === "empty" ||
    assessment.classification === "unsupported" ||
    assessment.classification === "injection"
  ) {
    const redirectText = assessment.tutorMessage;
    if (nextTurn >= 3) {
      const finalContent = `${redirectText}\n\nSince that was your final turn, here is the worked solution:\n\n${getSolutionText(run)}`;
      const visualization = getSolutionVisualization(run);
      newMessages.push({
        role: "tutor",
        content: finalContent,
        kind: "solution",
        isFallback,
        visualization,
      });
      return {
        nextRun: {
          ...run,
          turnCount: nextTurn,
          status: "completed",
          messages: newMessages,
          lastGap: assessment.gap,
          label: "Getting Started",
          summary:
            assessment.summary ??
            "All 3 turns were used. Review the worked solution above.",
          nextStep:
            assessment.nextStep ??
            getNextStepForGap(assessment.gap, run.customProblem?.title),
          evidence: assessment.evidence,
          traceValidated: true,
          isFallbackUsed: run.isFallbackUsed || isFallback,
        },
        assistantMessage: {
          kind: "solution",
          content: finalContent,
          isFallback,
          visualization,
        },
      };
    }

    newMessages.push({
      role: "tutor",
      content: redirectText,
      kind: "redirect",
      isFallback,
    });

    return {
      nextRun: {
        ...run,
        turnCount: nextTurn,
        messages: newMessages,
        lastGap: assessment.gap,
        isFallbackUsed: run.isFallbackUsed || isFallback,
      },
      assistantMessage: {
        kind: "redirect",
        content: redirectText,
        isFallback,
      },
    };
  }

  // 1. Correct answer -> complete immediately
  if (isCorrect) {
    const label: UnderstandingLabel =
      run.hintCount === 0 ? "Demonstrated Understanding" : "Developing";
    const summaryText =
      assessment.summary ??
      (run.hintCount === 0
        ? "You accurately traced the algorithm from start to finish."
        : "With guidance, you accurately completed the explanation.");
    const nextStep =
      assessment.nextStep ??
      (run.customProblem
        ? `Try applying ${run.customProblem.title} to a new edge-case input (such as an already-sorted or empty case).`
        : getNextStepForGap("NONE"));
    const visualization =
      assessment.visualization ?? getSolutionVisualization(run);

    newMessages.push({
      role: "tutor",
      content: assessment.tutorMessage,
      kind: "feedback",
      isFallback,
      visualization,
    });

    return {
      nextRun: {
        ...run,
        turnCount: nextTurn,
        status: "completed",
        messages: newMessages,
        lastGap: "NONE",
        label,
        summary: summaryText,
        nextStep,
        evidence: assessment.evidence,
        traceValidated: true,
        isFallbackUsed: run.isFallbackUsed || isFallback,
      },
      assistantMessage: {
        kind: "feedback",
        content: assessment.tutorMessage,
        isFallback,
        visualization,
      },
    };
  }

  // 2. Turn 3 and not correct -> force reference solution + summary
  if (nextTurn >= 3) {
    const finalContent = `${assessment.tutorMessage}\n\nHere is the worked solution:\n\n${getSolutionText(run)}`;
    const visualization =
      assessment.visualization ?? getSolutionVisualization(run);
    newMessages.push({
      role: "tutor",
      content: finalContent,
      kind: "solution",
      isFallback,
      visualization,
    });

    return {
      nextRun: {
        ...run,
        turnCount: nextTurn,
        status: "completed",
        messages: newMessages,
        lastGap: assessment.gap,
        label: "Getting Started",
        summary:
          assessment.summary ??
          "You completed all 3 turns. Explore the interactive worked visualization above.",
        nextStep:
          assessment.nextStep ??
          getNextStepForGap(assessment.gap, run.customProblem?.title),
        evidence: assessment.evidence,
        traceValidated: true,
        isFallbackUsed: run.isFallbackUsed || isFallback,
      },
      assistantMessage: {
        kind: "solution",
        content: finalContent,
        isFallback,
        visualization,
      },
    };
  }

  // 3. Turn 1 and essential info missing and no clarification used -> neutral clarification
  if (
    nextTurn === 1 &&
    assessment.essentialInfoMissing &&
    !run.clarificationUsed
  ) {
    newMessages.push({
      role: "tutor",
      content: assessment.tutorMessage,
      kind: "clarification",
      isFallback,
    });

    return {
      nextRun: {
        ...run,
        turnCount: nextTurn,
        clarificationUsed: true,
        messages: newMessages,
        lastGap: assessment.gap,
        isFallbackUsed: run.isFallbackUsed || isFallback,
      },
      assistantMessage: {
        kind: "clarification",
        content: assessment.tutorMessage,
        isFallback,
      },
    };
  }

  // 4. Otherwise issue next allowed hint and increment hintCount
  // Rule: If clarificationUsed, only Hint 1 may be issued in this run (max 1 hint).
  // Otherwise max 2 hints.
  const maxAllowedHints = run.clarificationUsed ? 1 : 2;
  const nextHintCount = Math.min(run.hintCount + 1, maxAllowedHints);

  newMessages.push({
    role: "tutor",
    content: assessment.tutorMessage,
    kind: "hint",
    isFallback,
    visualization: assessment.visualization ?? null,
  });

  return {
    nextRun: {
      ...run,
      turnCount: nextTurn,
      hintCount: nextHintCount,
      messages: newMessages,
      lastGap: assessment.gap,
      isFallbackUsed: run.isFallbackUsed || isFallback,
    },
    assistantMessage: {
      kind: "hint",
      content: assessment.tutorMessage,
      isFallback,
      visualization: assessment.visualization ?? null,
    },
  };
}

export function shouldUsePrecheck(message: string) {
  return precheckLearnerInput(message);
}
