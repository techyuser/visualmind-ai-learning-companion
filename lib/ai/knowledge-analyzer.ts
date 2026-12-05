import { GEMINI_MODEL, getGeminiClient } from "./gemini-client";
import { tryParseJson } from "./json-utils";
import { KnowledgeGraphSchema, type KnowledgeGraph } from "./socratic-schema";

const KNOWLEDGE_ANALYZER_PROMPT = `You are Module 1 (Knowledge Analyzer) of VISUALMIND AI.
Your job is to read ANY uploaded study material across ANY academic field (computer science, math, physics, biology, chemistry, economics, philosophy, etc.) and build a structured KnowledgeGraph JSON.

Extract dynamically from the material:
1. Main subject/domain and topic.
2. Individual concepts (with description, keyPrinciples, prerequisites, common misconceptions, and evidenceFromSource).
3. Relationships between concepts (from, to, relationship, explanation).
4. Learning objectives (with requiredUnderstanding and assessmentCriteria).

RULES:
- Do NOT invent facts or formulas not supported by the material or standard foundational definitions needed for clarity.
- Do NOT hardcode or assume a specific domain template; adapt to the actual material.
- Return ONLY valid JSON matching KnowledgeGraph (no markdown fences).`;

export function buildFallbackKnowledgeGraph(
  extractedText: string,
  topicTitle?: string
): KnowledgeGraph {
  const lines = extractedText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);
  const inferredTopic =
    topicTitle ?? lines[0]?.slice(0, 80) ?? "Uploaded Study Material";

  return {
    subject: "General Study Material",
    topic: inferredTopic,
    sourceReferences: lines.slice(0, 4).map((l, i) => ({
      id: `ref-${i + 1}`,
      excerpt: l.slice(0, 240),
    })),
    concepts: [
      {
        id: "concept-core",
        name: inferredTopic,
        description:
          lines.slice(0, 2).join(" ") ||
          "Core concept extracted from the uploaded material.",
        keyPrinciples: lines.slice(0, 4),
        prerequisites: [],
        misconceptions: [
          "Confusing surface terminology with the underlying mechanism or rule",
        ],
        evidenceFromSource: lines.slice(0, 3),
      },
    ],
    relationships: [],
    learningObjectives: [
      {
        id: "obj-1",
        description: `Explain the core principles, mechanism, and application of ${inferredTopic}.`,
        requiredUnderstanding: lines.slice(0, 3),
        assessmentCriteria: [
          "Accurate explanation in learner's own words",
          "Clear reasoning connecting cause and outcome",
        ],
      },
    ],
  };
}

export async function analyzeKnowledge(
  extractedText: string,
  topicTitle?: string
): Promise<{ graph: KnowledgeGraph; isFallback: boolean }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      graph: buildFallbackKnowledgeGraph(extractedText, topicTitle),
      isFallback: true,
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `UPLOADED MATERIAL:\n"""\n${extractedText.slice(0, 12000)}\n"""\n\nReturn the KnowledgeGraph JSON.`,
      config: {
        systemInstruction: KNOWLEDGE_ANALYZER_PROMPT,
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const parsed = tryParseJson(response.text ?? "");
    const validated = KnowledgeGraphSchema.safeParse(parsed);
    if (validated.success) {
      return { graph: validated.data, isFallback: false };
    }

    return {
      graph: buildFallbackKnowledgeGraph(extractedText, topicTitle),
      isFallback: true,
    };
  } catch {
    return {
      graph: buildFallbackKnowledgeGraph(extractedText, topicTitle),
      isFallback: true,
    };
  }
}
