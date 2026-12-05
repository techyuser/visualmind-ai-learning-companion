import type { GeminiAssessment, RunState } from "./tutor-schema";

export const FALLBACK_BANNER =
  "Backup guidance — AI service temporarily unavailable.";

export function buildFallbackAssessment(
  run: RunState,
  learnerMessage: string
): GeminiAssessment {
  if (run.customProblem) {
    const nextHint = run.hintCount === 0 ? "hint1" : "hint2";
    return {
      classification: "partially_correct",
      isCorrect: false,
      essentialInfoMissing: false,
      gap: "OTHER",
      evidence: [
        `${FALLBACK_BANNER} Evaluating your response for ${run.customProblem.title}.`,
      ],
      responseType: nextHint,
      tutorMessage: `${FALLBACK_BANNER} Focus on explaining the key steps for ${run.customProblem.title}: ${run.customProblem.requiredElements.slice(0, 2).join(", ")}.`,
      summary: null,
      nextStep: null,
    };
  }

  const lower = learnerMessage.toLowerCase();
  const hasMid4 = /\b4\b/.test(lower) && /\b23\b/.test(lower);
  const hasMid6 = /\b6\b/.test(lower) && /\b38\b/.test(lower);
  const hasMid5 = /\b5\b/.test(lower) && /\b31\b/.test(lower);
  const hasCount3 = /\b3\b/.test(lower) || /\bthree\b/.test(lower);

  // If they provided all key trace elements, accept it
  if (hasMid4 && hasMid6 && hasMid5 && hasCount3) {
    return {
      classification: "correct",
      isCorrect: true,
      essentialInfoMissing: false,
      gap: "NONE",
      evidence: [
        `${FALLBACK_BANNER} Trace includes midpoints 4 (23), 6 (38), 5 (31), and 3 inspections.`,
      ],
      responseType: "summary",
      tutorMessage: `${FALLBACK_BANNER} Your trace correctly identifies the midpoints (4, 6, 5), target index 5, and 3 middle elements inspected.`,
      summary:
        "You accurately traced Binary Search from initial boundaries through midpoints 4, 6, and 5 to locate 31 at index 5 in 3 inspections.",
      nextStep:
        "Try tracing a search where the target is absent (for example, target = 20) using the low <= high termination condition.",
    };
  }

  const nextHint = run.hintCount === 0 ? "hint1" : "hint2";
  const tutorMessage =
    nextHint === "hint1"
      ? `${FALLBACK_BANNER} Start by setting low = 0 and high = 8. Calculate the first midpoint using mid = floor((low + high) / 2), check array[mid], and compare it with 31.`
      : `${FALLBACK_BANNER} After the first comparison, update low or high to narrow the search range (excluding mid), then compute the new midpoint and compare again.`;

  return {
    classification: hasMid4 ? "partially_correct" : "incorrect",
    isCorrect: false,
    essentialInfoMissing: false,
    gap: hasMid4 ? "BOUNDARY_UPDATE" : "MIDPOINT",
    evidence: [
      `${FALLBACK_BANNER} Complete trace with all midpoints (4, 6, 5), boundary updates, and count (3) not yet shown.`,
    ],
    responseType: nextHint,
    tutorMessage,
    summary: null,
    nextStep: null,
  };
}
