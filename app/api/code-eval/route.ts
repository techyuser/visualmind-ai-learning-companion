import vm from "node:vm";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  GEMINI_MODEL,
  getGeminiClient,
  withTimeout,
} from "@/lib/ai/gemini-client";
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

function evaluateJavaScriptInSandbox(
  userCode: string,
  testCases: Array<{ input: string; expectedOutput: string }>
): z.infer<typeof CodeEvalResponseSchema> {
  const fnMatch = /function\s+([a-zA-Z_$][\w$]*)\s*\(/.exec(userCode);
  const fnName = fnMatch?.[1];
  const results: z.infer<typeof CodeEvalResponseSchema>["results"] = [];
  let syntaxError: string | null = null;

  if (!fnName) {
    return {
      syntaxError: "Define a named function (e.g. function solve(nums) { ... }) to run tests.",
      allPassed: false,
      results: testCases.map((tc) => ({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: "N/A",
        passed: false,
        feedback: "No function definition found.",
      })),
      stepByStepTrace: [],
    };
  }

  for (const tc of testCases) {
    try {
      const parsedInput = JSON.parse(tc.input);
      const sandbox = { result: undefined as unknown };
      const script = `${userCode}\nresult = ${fnName}(${JSON.stringify(parsedInput)});`;
      vm.runInNewContext(script, sandbox, { timeout: 300 });
      const actual = JSON.stringify(sandbox.result);
      const normalizedExpected = tc.expectedOutput.replace(/\s+/g, "");
      const normalizedActual = (actual ?? "undefined").replace(/\s+/g, "");
      const passed = normalizedActual === normalizedExpected;
      results.push({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: actual ?? "undefined",
        passed,
        feedback: passed
          ? "Output matched expected result in local JS sandbox."
          : `Expected ${tc.expectedOutput}, got ${actual ?? "undefined"}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Runtime error";
      if (err instanceof SyntaxError) {
        syntaxError = msg;
      }
      results.push({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: `Error: ${msg}`,
        passed: false,
        feedback: msg,
      });
    }
  }

  return {
    syntaxError,
    allPassed: !syntaxError && results.every((r) => r.passed),
    results,
    stepByStepTrace: [
      {
        step: 1,
        codeLine: `function ${fnName}(...)`,
        variables: `Tested ${testCases.length} case(s) in isolated JS sandbox`,
        explanation: syntaxError
          ? `Syntax error detected: ${syntaxError}`
          : "Executed your JavaScript function directly against all sample test cases.",
      },
    ],
  };
}

function buildStaticFallbackEvaluation(
  language: "java" | "javascript" | "python" | "c" | "cpp",
  userCode: string,
  testCases: Array<{ input: string; expectedOutput: string }>
): z.infer<typeof CodeEvalResponseSchema> {
  if (language === "javascript") {
    return evaluateJavaScriptInSandbox(userCode, testCases);
  }

  const trimmed = userCode.trim();
  const hasTodoOnly =
    trimmed.includes("TODO") &&
    (trimmed.includes("pass\n") || trimmed.endsWith("pass") || trimmed.includes("return 0;") || trimmed.includes("return nums;"));

  const openBraces = (trimmed.match(/\{/g) ?? []).length;
  const closeBraces = (trimmed.match(/\}/g) ?? []).length;
  const openParens = (trimmed.match(/\(/g) ?? []).length;
  const closeParens = (trimmed.match(/\)/g) ?? []).length;

  let syntaxError: string | null = null;
  if (language !== "python" && openBraces !== closeBraces) {
    syntaxError = `Mismatched curly braces: ${openBraces} '{' vs ${closeBraces} '}'.`;
  } else if (openParens !== closeParens) {
    syntaxError = `Mismatched parentheses: ${openParens} '(' vs ${closeParens} ')'.`;
  }

  const lines = trimmed
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("//") && !l.startsWith("#"));

  return {
    syntaxError,
    allPassed: false,
    results: testCases.map((tc) => ({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: syntaxError
        ? `Syntax Error: ${syntaxError}`
        : hasTodoOnly
          ? "Incomplete starter code (TODO not yet implemented)"
          : `Static check passed (${language.toUpperCase()}) — live AI runner quota reached`,
      passed: false,
      feedback: syntaxError
        ? syntaxError
        : hasTodoOnly
          ? "Replace the TODO placeholder with your implementation, then re-run."
          : `Syntax structure looks valid for ${language.toUpperCase()}. Switch IDE language to JavaScript for instant offline sandbox execution, or retry when Gemini quota resets.`,
    })),
    stepByStepTrace: lines.slice(0, 6).map((line, idx) => ({
      step: idx + 1,
      codeLine: line,
      variables: `Language: ${language.toUpperCase()}`,
      explanation: `Parsed statement ${idx + 1} during static validation.`,
    })),
  };
}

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
      return NextResponse.json({
        ok: true,
        evaluation: buildStaticFallbackEvaluation(language, userCode, testCases),
      });
    }

    try {
      const response = await withTimeout(
        ai.models.generateContent({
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
        })
      );

      const rawJson = tryParseJson(response.text ?? "");
      const validated = CodeEvalResponseSchema.safeParse(rawJson);
      if (validated.success) {
        return NextResponse.json({
          ok: true,
          evaluation: validated.data,
        });
      }
    } catch {
      // Fall back to local sandbox / static evaluation on Gemini quota or network errors
    }

    return NextResponse.json({
      ok: true,
      evaluation: buildStaticFallbackEvaluation(language, userCode, testCases),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Error while evaluating code." },
      { status: 500 }
    );
  }
}
