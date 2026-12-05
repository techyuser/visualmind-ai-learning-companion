import { GEMINI_MODEL, getGeminiClient } from "./ai/gemini-client";
import { tryParseJson } from "./ai/json-utils";
import { buildFallbackAssessment } from "./fallback";
import { buildTutorUserPrompt, TUTOR_SYSTEM_PROMPT } from "./tutor-prompt";
import {
  GapCodeSchema,
  GeminiAssessmentSchema,
  GeminiClassificationSchema,
  GeminiResponseTypeSchema,
  VisualizationPayloadSchema,
  type GeminiAssessment,
  type RunState,
} from "./tutor-schema";

export interface GeminiEvalResult {
  assessment: GeminiAssessment;
  isFallback: boolean;
}

function normalizeAssessment(raw: unknown): GeminiAssessment | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = { ...(raw as Record<string, unknown>) };

  // Normalize classification synonyms
  if (typeof obj.classification === "string") {
    const c = obj.classification.toLowerCase().trim();
    if (c === "incomplete" || c === "partial") obj.classification = "partially_correct";
    else if (c === "wrong") obj.classification = "incorrect";
    else if (!GeminiClassificationSchema.safeParse(c).success) {
      obj.classification = obj.isCorrect ? "correct" : "incorrect";
    }
  }

  // Normalize gap enum
  if (!GapCodeSchema.safeParse(obj.gap).success) {
    obj.gap = obj.isCorrect ? "NONE" : "OTHER";
  }

  // Normalize responseType enum
  if (!GeminiResponseTypeSchema.safeParse(obj.responseType).success) {
    obj.responseType = obj.isCorrect ? "summary" : "hint1";
  }

  // Ensure evidence is a non-empty string array
  if (!Array.isArray(obj.evidence) || obj.evidence.length === 0) {
    obj.evidence = ["Evaluated learner response against Binary Search Concept Card."];
  }

  // If visualization fails schema validation, drop only visualization instead of failing the whole turn
  if (obj.visualization !== undefined && obj.visualization !== null) {
    const visCheck = VisualizationPayloadSchema.safeParse(obj.visualization);
    if (!visCheck.success) {
      obj.visualization = null;
    }
  }

  const parsed = GeminiAssessmentSchema.safeParse(obj);
  return parsed.success ? parsed.data : null;
}

export async function evaluateWithGemini(
  run: RunState,
  learnerMessage: string
): Promise<GeminiEvalResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      assessment: buildFallbackAssessment(run, learnerMessage),
      isFallback: true,
    };
  }

  try {
    const userPrompt = buildTutorUserPrompt(run, learnerMessage);

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction: TUTOR_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const normalized = normalizeAssessment(tryParseJson(response.text ?? ""));
    if (normalized) {
      return { assessment: normalized, isFallback: false };
    }

    // Retry once with repair instruction
    const repairResponse = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `${userPrompt}\n\nYour previous response failed JSON schema validation. Return ONLY a valid JSON object matching the required schema.`,
      config: {
        systemInstruction: TUTOR_SYSTEM_PROMPT,
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const repaired = normalizeAssessment(
      tryParseJson(repairResponse.text ?? "")
    );
    if (repaired) {
      return { assessment: repaired, isFallback: false };
    }

    return {
      assessment: buildFallbackAssessment(run, learnerMessage),
      isFallback: true,
    };
  } catch {
    return {
      assessment: buildFallbackAssessment(run, learnerMessage),
      isFallback: true,
    };
  }
}
