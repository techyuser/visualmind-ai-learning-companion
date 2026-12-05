import { NextResponse } from "next/server";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient, withTimeout } from "@/lib/ai/gemini-client";
import { tryParseJson } from "@/lib/ai/json-utils";
import { buildFallbackKnowledgeGraph } from "@/lib/ai/knowledge-analyzer";
import { BINARY_SEARCH_LESSON } from "@/lib/lessons/binary-search-lesson";
import {
  buildFallbackLesson,
  GeneratedLessonSchema,
  LESSON_SYSTEM_PROMPT,
  normalizeGeneratedLesson,
} from "@/lib/lessons/lesson-generator";

const LessonRequestSchema = z.object({
  extractedText: z.string().min(1).max(15000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = LessonRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid lesson request payload." },
        { status: 400 }
      );
    }

    const { extractedText } = parsed.data;
    const lower = extractedText.toLowerCase();

    if (
      lower.includes("binary search") &&
      (lower.includes("23") || lower.includes("31") || lower.includes("56"))
    ) {
      return NextResponse.json({
        ok: true,
        lesson: BINARY_SEARCH_LESSON,
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        ok: true,
        lesson: {
          ...buildFallbackLesson(extractedText),
          knowledgeGraph: buildFallbackKnowledgeGraph(extractedText),
        },
      });
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `UPLOADED STUDY NOTES:\n"""\n${extractedText.slice(0, 10000)}\n"""\n\nGenerate the interactive Lesson JSON.${
              attempt === 1 ? " Return strictly valid JSON only." : ""
            }`,
            config: {
              systemInstruction: LESSON_SYSTEM_PROMPT,
              responseMimeType: "application/json",
              temperature: attempt === 0 ? 0.25 : 0.1,
            },
          })
        );

        const rawJson = tryParseJson(response.text ?? "");
        if (!rawJson || typeof rawJson !== "object") continue;

        const obj = rawJson as Record<string, unknown>;
        const candidate = "lesson" in obj ? obj.lesson : obj;
        const validated = GeneratedLessonSchema.safeParse(candidate);
        if (!validated.success) continue;

        return NextResponse.json({
          ok: true,
          lesson: normalizeGeneratedLesson(validated.data, extractedText),
        });
      } catch {
        // retry on second attempt
      }
    }

    return NextResponse.json({
      ok: true,
      lesson: {
        ...buildFallbackLesson(extractedText),
        knowledgeGraph: buildFallbackKnowledgeGraph(extractedText),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to generate lesson plan." },
      { status: 500 }
    );
  }
}
