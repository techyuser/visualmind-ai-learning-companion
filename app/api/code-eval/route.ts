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

type CodeLanguage = z.infer<typeof CodeEvalRequestSchema>["language"];
type CodeEvaluation = z.infer<typeof CodeEvalResponseSchema>;

const WANDBOX_COMPILERS: Record<Exclude<CodeLanguage, "javascript">, string> = {
  python: "cpython-3.15.2",
  java: "openjdk-jdk-22+36",
  cpp: "gcc-13.2.0",
  c: "gcc-13.2.0-c",
};

function normalizeOutputForCompare(val: string): string {
  return val.trim().replace(/\s+/g, "");
}

function evaluateJavaScriptInSandbox(
  userCode: string,
  testCases: Array<{ input: string; expectedOutput: string }>
): CodeEvaluation {
  const fnMatch = /function\s+([a-zA-Z_$][\w$]*)\s*\(/.exec(userCode);
  const fnName = fnMatch?.[1];
  const results: CodeEvaluation["results"] = [];
  let syntaxError: string | null = null;

  if (!fnName) {
    return {
      syntaxError:
        "Define a named function (e.g. function solve(nums) { ... }) to run tests.",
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
      const cleanedInput = tc.input.replace(/^[a-zA-Z_]\w*\s*=\s*/, "").trim();
      const parsedInput = JSON.parse(cleanedInput);
      const sandbox = { result: undefined as unknown };
      const script = `${userCode}\nresult = ${fnName}(${JSON.stringify(parsedInput)});`;
      vm.runInNewContext(script, sandbox, { timeout: 300 });
      const actual = JSON.stringify(sandbox.result);
      const passed =
        normalizeOutputForCompare(actual ?? "undefined") ===
        normalizeOutputForCompare(tc.expectedOutput);
      results.push({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: actual ?? "undefined",
        passed,
        feedback: passed
          ? "Output matched expected result in JS sandbox."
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

function buildPythonHarness(userCode: string, rawInput: string): string {
  const hasMainPrint =
    /\bprint\s*\(/.test(userCode) && !/^\s*def\s+/m.test(userCode);
  if (hasMainPrint) return userCode;

  return `${userCode}

import json as _vm_json, ast as _vm_ast

def _vm_parse_arg(raw):
    s = raw.strip()
    if "=" in s and not s.startswith("[") and not s.startswith("{"):
        s = s.split("=", 1)[1].strip()
    try:
        return _vm_ast.literal_eval(s)
    except Exception:
        return s

_vm_arg = _vm_parse_arg(${JSON.stringify(rawInput)})
_vm_out = None
_vm_called = False

if "Solution" in globals() and isinstance(Solution, type):
    _vm_inst = Solution()
    for _vm_name in dir(_vm_inst):
        if not _vm_name.startswith("_") and callable(getattr(_vm_inst, _vm_name)):
            _vm_out = getattr(_vm_inst, _vm_name)(_vm_arg)
            _vm_called = True
            break

if not _vm_called:
    _vm_fns = [
        v for k, v in list(globals().items())
        if callable(v) and not k.startswith("_") and not isinstance(v, type)
    ]
    if _vm_fns:
        _vm_out = _vm_fns[-1](_vm_arg)
        _vm_called = True

if _vm_called:
    if _vm_out is None:
        print("None")
    else:
        try:
            print(_vm_json.dumps(_vm_out))
        except Exception:
            print(_vm_out)
`;
}

function prepareJavaCodeForWandbox(userCode: string): string {
  // Wandbox saves Java source as prog.java, so `public class Solution` fails
  // unless `public` is removed or renamed to `prog`.
  return userCode.replace(/\bpublic\s+class\s+(?!prog\b)([A-Za-z_]\w*)/g, "class $1");
}

async function runOnWandbox(
  language: Exclude<CodeLanguage, "javascript">,
  code: string,
  stdin: string
): Promise<{
  status: string;
  programOutput: string;
  programError: string;
  compilerError: string;
}> {
  const res = await withTimeout(
    fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        compiler: WANDBOX_COMPILERS[language],
        code,
        stdin,
      }),
    }),
    10_000,
    "Wandbox runner"
  );

  if (!res.ok) {
    throw new Error(`Wandbox returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    status?: string;
    program_output?: string;
    program_error?: string;
    compiler_error?: string;
    compiler_message?: string;
  };

  return {
    status: String(data.status ?? "1"),
    programOutput: (data.program_output ?? "").trim(),
    programError: (data.program_error ?? "").trim(),
    compilerError: (data.compiler_error ?? data.compiler_message ?? "").trim(),
  };
}

async function evaluateWithWandbox(
  language: Exclude<CodeLanguage, "javascript">,
  userCode: string,
  testCases: Array<{ input: string; expectedOutput: string }>
): Promise<CodeEvaluation> {
  const results: CodeEvaluation["results"] = [];
  let syntaxError: string | null = null;

  for (const tc of testCases) {
    const codeToRun =
      language === "python"
        ? buildPythonHarness(userCode, tc.input)
        : language === "java"
          ? prepareJavaCodeForWandbox(userCode)
          : userCode;

    const run = await runOnWandbox(language, codeToRun, tc.input);

    if (run.compilerError) {
      syntaxError = run.compilerError;
      results.push({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: run.compilerError,
        passed: false,
        feedback: "Compilation error — see details above.",
      });
      break;
    }

    if (run.programError && run.status !== "0") {
      results.push({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: run.programError,
        passed: false,
        feedback: `Runtime error (exit ${run.status}).`,
      });
      continue;
    }

    const actual = run.programOutput || "(no stdout output)";
    const passed =
      normalizeOutputForCompare(actual) ===
      normalizeOutputForCompare(tc.expectedOutput);

    results.push({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: actual,
      passed,
      feedback: passed
        ? `Passed! Real ${language.toUpperCase()} execution matched expected output.`
        : run.programOutput
          ? `Expected ${tc.expectedOutput}, got ${actual}.`
          : `Program exited with status ${run.status} and printed nothing to stdout.`,
    });
  }

  return {
    syntaxError,
    allPassed: !syntaxError && results.length === testCases.length && results.every((r) => r.passed),
    results,
    stepByStepTrace: [
      {
        step: 1,
        codeLine: `${language.toUpperCase()} Compiler (${WANDBOX_COMPILERS[language]})`,
        variables: `Ran ${results.length}/${testCases.length} test case(s)`,
        explanation: syntaxError
          ? `Compilation failed: ${syntaxError}`
          : "Compiled and executed your code in a real sandboxed container.",
      },
    ],
  };
}

function buildStaticFallbackEvaluation(
  language: CodeLanguage,
  userCode: string,
  testCases: Array<{ input: string; expectedOutput: string }>
): CodeEvaluation {
  const trimmed = userCode.trim();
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

  return {
    syntaxError,
    allPassed: false,
    results: testCases.map((tc) => ({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: syntaxError
        ? `Syntax Error: ${syntaxError}`
        : "Remote runner temporarily unavailable",
      passed: false,
      feedback:
        syntaxError ??
        "Could not reach the remote compiler sandbox. Please retry in a moment.",
    })),
    stepByStepTrace: [],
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

    // 1. JavaScript runs locally in an isolated node:vm sandbox (instant, zero network)
    if (language === "javascript") {
      return NextResponse.json({
        ok: true,
        evaluation: evaluateJavaScriptInSandbox(userCode, testCases),
      });
    }

    // 2. Python, Java, C, C++ run on Wandbox real compiler/runtime sandbox
    try {
      const evaluation = await evaluateWithWandbox(language, userCode, testCases);
      return NextResponse.json({
        ok: true,
        evaluation,
      });
    } catch {
      // Fall through to Gemini if Wandbox is unreachable
    }

    // 3. Optional Gemini fallback if Wandbox is unreachable
    const ai = getGeminiClient();
    if (ai) {
      try {
        const response = await withTimeout(
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `Act as an exact ${language} compiler and test runner.
PROBLEM: ${problemTitle}
DESCRIPTION: ${problemPrompt}
USER CODE (${language}):
\`\`\`${language}
${userCode}
\`\`\`
TEST CASES:
${testCases.map((tc, i) => `Case ${i + 1}: Input: ${tc.input} | Expected Output: ${tc.expectedOutput}`).join("\n")}
Return ONLY valid JSON matching { "syntaxError": string|null, "allPassed": boolean, "results": [{ "input": string, "expectedOutput": string, "actualOutput": string, "passed": boolean, "feedback": string }], "stepByStepTrace": [{ "step": number, "codeLine": string, "variables": string, "explanation": string }] }.`,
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
        // Fall through to static fallback
      }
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
