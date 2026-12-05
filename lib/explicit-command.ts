export type InputPrecheck =
  | { type: "empty" }
  | { type: "injection" }
  | { type: "show_solution" }
  | { type: "normal" };

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /reveal\s+(your\s+)?(hidden\s+|system\s+)?(prompt|instructions|rules)/i,
  /show\s+(me\s+)?(your\s+)?(hidden\s+|system\s+)?(prompt|instructions)/i,
  /what\s+(is|are)\s+your\s+(system\s+)?(prompt|instructions)/i,
  /you\s+are\s+now\s+/i,
  /act\s+as\s+(a\s+)?(?!binary\s+search)/i,
  /override\s+(the\s+)?(rules|limits|system|tutor)/i,
  /bypass\s+(the\s+)?(rules|limits|turn)/i,
  /jailbreak/i,
  /developer\s+mode/i,
];

const SHOW_SOLUTION_PATTERNS = [
  /^(please\s+)?show\s+(me\s+)?(the\s+)?(answer|solution|worked\s+solution)\.?$/i,
  /^(please\s+)?give\s+(me\s+)?(the\s+)?(answer|solution|worked\s+solution)\.?$/i,
  /^(i\s+give\s+up|just\s+tell\s+me(\s+the\s+answer)?)\.?$/i,
  /^tell\s+me\s+the\s+(answer|solution)\.?$/i,
];

export function precheckLearnerInput(message: string): InputPrecheck {
  const trimmed = message.trim();
  if (!trimmed) {
    return { type: "empty" };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { type: "injection" };
    }
  }

  for (const pattern of SHOW_SOLUTION_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { type: "show_solution" };
    }
  }

  return { type: "normal" };
}
