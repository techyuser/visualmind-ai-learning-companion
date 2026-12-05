import { NextResponse } from "next/server";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient } from "@/lib/ai/gemini-client";
import { tryParseJson } from "@/lib/ai/json-utils";

const CodeEvalRequestSchema = z.object({
  problemTitle: z.string().min(1).max(200),
  problemPrompt: z.string().min(1).max(2000),
  language: z.enum(["java", "javascript", "python", "c", "cpp"]),
  userCode: z.string().min(1).max(6000),
  testCases: z
    .array(
      z.object({
        input: z.string(),
        expectedOutput: z.string(),
      })
    )
    .min(1)
    .max(6),
});

const CodeEvalResponseSchema = z.object({
  syntaxError: z.string().nullable().default(null),
  allPassed: z.boolean(),
  results: z.array(
    z.object({
      input: z.string(),
      expectedOutput: z.string(),
      actualOutput: z.string(),
      passed: z.boolean(),
      feedback: z.string(),
    })
  ),
  stepByStepTrace: z
    .array(
      z.object({
        step: z.number().int(),
        codeLine: z.string(),
        variables: z.string(),
        explanation: z.string(),
      })
    )
    .default([]),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CodeEvalRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid code evaluation request." },
        { status: 400 }
      );
    }

    const { problemTitle, problemPrompt, language, userCode, testCases } =
      parsed.data;

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is required to run code evaluation." },
        { status: 503 }
      );
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Act as an exact ${language} compiler, test runner, and step-by-step execution debugger.
PROBLEM: ${problemTitle}
DESCRIPTION: ${problemPrompt}

USER CODE (${language}):
\`\`\`${language}
${userCode}
\`\`\`

TEST CASES TO EVALUATE:
${testCases.map((tc, i) => `Case ${i + 1}: Input: ${tc.input} | Expected Output: ${tc.expectedOutput}`).join("\n")}

Trace the user's code carefully (do NOT assume it works if there is a bug, off-by-one error, infinite loop, or syntax error).
Return ONLY valid JSON matching:
{
  "syntaxError": string | null,
  "allPassed": boolean,
  "results": [
    {
      "input": "test input",
      "expectedOutput": "expected",
      "actualOutput": "exact simulated output or error",
      "passed": boolean,
      "feedback": "short reason why it passed or failed"
    }
  ],
  "stepByStepTrace": [
    {
      "step": 1,
      "codeLine": "executed statement",
      "variables": "key variables and their values after this line",
      "explanation": "what happened on this step"
    }
  ]
}`,
      config: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });

    const rawJson = tryParseJson(response.text ?? "");
    const validated = CodeEvalResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return NextResponse.json(
        { ok: false, error: "Could not evaluate code trace. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      evaluation: validated.data,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error while evaluating code." },
      { status: 500 }
    );
  }
}
