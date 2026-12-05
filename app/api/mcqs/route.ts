import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { PracticeMcq } from "@/types/visualmind";

const McqRequestSchema = z.object({
  topicTitle: z.string().min(1).max(300),
  notesContext: z.string().min(1).max(15000),
  count: z.number().int().min(5).max(30).default(20),
  offset: z.number().int().min(0).max(60).default(0),
  difficulty: z.enum(["standard", "challenger"]).optional().default("standard"),
});

const McqItemSchema = z.object({
  id: z.string().optional(),
  question: z.string().min(5),
  options: z.array(z.string()).min(2).max(6),
  correctIndex: z.number().int().min(0),
  explanation: z.string().min(3),
});

function extractMcqArray(raw: string): unknown[] {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const tryDirect = (str: string): unknown[] | null => {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.mcqs)) {
        return parsed.mcqs;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryDirect(trimmed);
  if (direct) return direct;

  // Try extracting outermost {...} or [...]
  const firstObj = trimmed.indexOf("{");
  const lastObj = trimmed.lastIndexOf("}");
  if (firstObj !== -1 && lastObj > firstObj) {
    const res = tryDirect(trimmed.slice(firstObj, lastObj + 1));
    if (res) return res;
  }

  const firstArr = trimmed.indexOf("[");
  const lastArr = trimmed.lastIndexOf("]");
  if (firstArr !== -1 && lastArr > firstArr) {
    const res = tryDirect(trimmed.slice(firstArr, lastArr + 1));
    if (res) return res;
  }

  return [];
}

async function generateMcqChunk(
  ai: GoogleGenAI,
  topicTitle: string,
  notesContext: string,
  chunkSize: number,
  offset: number,
  difficulty: "standard" | "challenger"
): Promise<PracticeMcq[]> {
  const difficultyInstruction =
    difficulty === "challenger"
      ? `Generate ${chunkSize} HARD PSET-LEVEL CHALLENGER multiple-choice questions (questions ${offset + 1} to ${offset + chunkSize}) on the SAME topic.
QUALITY STANDARD (PSET-GRADE RIGOR):
- Do NOT ask trivial recall or textbook definition questions.
- Every question MUST be a concrete multi-step tracing, output-prediction, or multi-concept synthesis problem (for programming/CS: include a short self-contained code snippet and ask for the exact output or final state, combining 2-3 subtle interactions such as reference vs value, caching/pooling, short-circuit vs non-short-circuit operators, boundary/fallthrough rules, or side effects; for math/science/other fields: multi-step quantitative or causal edge-case scenarios).
- Make the 4 options realistic values/outcomes that correspond to specific misconceptions, and give a clear step-by-step trace in "explanation".`
      : `Generate ${chunkSize} distinct multiple-choice questions (questions ${offset + 1} to ${offset + chunkSize}) calibrated to university PSET rigor.
QUALITY STANDARD:
- Include concrete code-tracing / output-prediction / multi-step application problems alongside conceptual edge-case questions (avoid trivial one-word definition recall).
- Test subtle interactions, boundary conditions, and common misconceptions grounded in the study material.
- Each question must have 4 realistic options, 1 correctIndex (0-3), and a step-by-step explanation.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: `TOPIC: ${topicTitle}
STUDY MATERIAL:
"""
${notesContext.slice(0, 10000)}
"""

${difficultyInstruction}
Each question must have 4 options, 1 correctIndex (0-3), and a clear explanation.
Return ONLY valid JSON: { "mcqs": [ { "question": "...", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "..." } ] }`,
    config: {
      responseMimeType: "application/json",
      temperature: 0.35,
    },
  });

  const rawList = extractMcqArray(response.text ?? "");
  return rawList
    .map((item, idx) => {
      const check = McqItemSchema.safeParse(item);
      if (!check.success) return null;
      return {
        id: `mcq-${offset + idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
        question: check.data.question,
        options: check.data.options,
        correctIndex: Math.min(
          check.data.correctIndex,
          check.data.options.length - 1
        ),
        explanation: check.data.explanation,
      };
    })
    .filter((x): x is PracticeMcq => x !== null);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = McqRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid MCQ generation request." },
        { status: 400 }
      );
    }

    const { topicTitle, notesContext, count, offset, difficulty } = parsed.data;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey || apiKey.trim() === "") {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is missing." },
        { status: 503 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // Split into chunks of 10 in parallel so Gemini never truncates large batches
    const chunks: Array<{ size: number; chunkOffset: number }> = [];
    let remaining = count;
    let curOffset = offset;
    while (remaining > 0) {
      const size = Math.min(10, remaining);
      chunks.push({ size, chunkOffset: curOffset });
      remaining -= size;
      curOffset += size;
    }

    const results = await Promise.all(
      chunks.map((c) =>
        generateMcqChunk(
          ai,
          topicTitle,
          notesContext,
          c.size,
          c.chunkOffset,
          difficulty
        ).catch(
          () => [] as PracticeMcq[]
        )
      )
    );

    const mcqs = results.flat();
    if (mcqs.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Could not generate valid MCQs. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      mcqs,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error generating MCQ batch." },
      { status: 500 }
    );
  }
}
