"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import {
  Play,
  RotateCcw,
  Eye,
  CheckCircle2,
  XCircle,
  Terminal,
  ListTree,
  Loader2,
  Code2,
} from "lucide-react";
import type { CodingProblem } from "@/types/visualmind";

interface CodingLabProps {
  problems: CodingProblem[];
}

interface EvalResult {
  syntaxError: string | null;
  allPassed: boolean;
  results: Array<{
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    feedback: string;
  }>;
  stepByStepTrace: Array<{
    step: number;
    codeLine: string;
    variables: string;
    explanation: string;
  }>;
}

type IdeLanguage = CodingProblem["language"];

const LANGUAGE_OPTIONS: Array<{ value: IdeLanguage; label: string }> = [
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
  { value: "cpp", label: "C++" },
  { value: "c", label: "C" },
  { value: "javascript", label: "JavaScript" },
];

function getStarterTemplate(
  problem: CodingProblem | undefined,
  lang: IdeLanguage
): string {
  if (!problem) return "";
  if (lang === problem.language) return problem.starterCode;
  switch (lang) {
    case "java":
      return `import java.util.*;\n\npublic class Solution {\n  public static void main(String[] args) {\n    // TODO: implement ${problem.title}\n  }\n}\n`;
    case "cpp":
      return `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n  // TODO: implement ${problem.title}\n  return 0;\n}\n`;
    case "c":
      return `#include <stdio.h>\n\nint main(void) {\n  // TODO: implement ${problem.title}\n  return 0;\n}\n`;
    case "python":
      return `def solve(nums):\n    # TODO: implement ${problem.title}\n    pass\n`;
    case "javascript":
    default:
      return `function solve(nums) {\n  // TODO: implement ${problem.title}\n}\n`;
  }
}

function getReferenceSolution(
  problem: CodingProblem,
  lang: IdeLanguage
): string {
  if (lang === problem.language) {
    return problem.solutionCode;
  }

  const lower = `${problem.title} ${problem.prompt}`.toLowerCase();
  const isReverse = lower.includes("reverse");
  const isMax = lower.includes("max") || lower.includes("largest");
  const isSort = lower.includes("sort");

  if (isReverse) {
    switch (lang) {
      case "java":
        return `public class Solution {\n  public static int[] reverse(int[] nums) {\n    int left = 0, right = nums.length - 1;\n    while (left < right) {\n      int tmp = nums[left];\n      nums[left] = nums[right];\n      nums[right] = tmp;\n      left++;\n      right--;\n    }\n    return nums;\n  }\n}`;
      case "cpp":
        return `#include <vector>\n#include <utility>\nusing namespace std;\n\nvector<int> reverseArray(vector<int>& nums) {\n  int left = 0, right = (int)nums.size() - 1;\n  while (left < right) {\n    swap(nums[left++], nums[right--]);\n  }\n  return nums;\n}`;
      case "c":
        return `void reverseArray(int nums[], int n) {\n  int left = 0, right = n - 1;\n  while (left < right) {\n    int tmp = nums[left];\n    nums[left++] = nums[right];\n    nums[right--] = tmp;\n  }\n}`;
      case "python":
        return `def reverse_array(nums):\n    left, right = 0, len(nums) - 1\n    while left < right:\n        nums[left], nums[right] = nums[right], nums[left]\n        left += 1\n        right -= 1\n    return nums`;
      case "javascript":
        return `function reverseArray(nums) {\n  let left = 0, right = nums.length - 1;\n  while (left < right) {\n    [nums[left], nums[right]] = [nums[right], nums[left]];\n    left++;\n    right--;\n  }\n  return nums;\n}`;
    }
  }

  if (isSort) {
    switch (lang) {
      case "java":
        return `class Solution {\n  public int[] sortArray(int[] nums) {\n    mergeSort(nums, 0, nums.length - 1);\n    return nums;\n  }\n  private void mergeSort(int[] a, int l, int r) {\n    if (l >= r) return;\n    int m = l + (r - l) / 2;\n    mergeSort(a, l, m);\n    mergeSort(a, m + 1, r);\n    int[] tmp = new int[r - l + 1];\n    int i = l, j = m + 1, k = 0;\n    while (i <= m && j <= r) tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];\n    while (i <= m) tmp[k++] = a[i++];\n    while (j <= r) tmp[k++] = a[j++];\n    System.arraycopy(tmp, 0, a, l, tmp.length);\n  }\n}`;
      case "cpp":
        return `#include <vector>\nusing namespace std;\n\nvoid mergeSort(vector<int>& a, int l, int r) {\n  if (l >= r) return;\n  int m = l + (r - l) / 2;\n  mergeSort(a, l, m);\n  mergeSort(a, m + 1, r);\n  vector<int> tmp;\n  int i = l, j = m + 1;\n  while (i <= m && j <= r) tmp.push_back(a[i] <= a[j] ? a[i++] : a[j++]);\n  while (i <= m) tmp.push_back(a[i++]);\n  while (j <= r) tmp.push_back(a[j++]);\n  for (int k = 0; k < (int)tmp.size(); k++) a[l + k] = tmp[k];\n}`;
      case "c":
        return `void merge(int a[], int l, int m, int r) {\n  int n = r - l + 1, tmp[n], i = l, j = m + 1, k = 0;\n  while (i <= m && j <= r) tmp[k++] = a[i] <= a[j] ? a[i++] : a[j++];\n  while (i <= m) tmp[k++] = a[i++];\n  while (j <= r) tmp[k++] = a[j++];\n  for (k = 0; k < n; k++) a[l + k] = tmp[k];\n}\nvoid mergeSort(int a[], int l, int r) {\n  if (l >= r) return;\n  int m = l + (r - l) / 2;\n  mergeSort(a, l, m);\n  mergeSort(a, m + 1, r);\n  merge(a, l, m, r);\n}`;
      case "python":
        return `def sort_array(nums):\n    if len(nums) <= 1:\n        return nums\n    mid = len(nums) // 2\n    left = sort_array(nums[:mid])\n    right = sort_array(nums[mid:])\n    res, i, j = [], 0, 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]:\n            res.append(left[i]); i += 1\n        else:\n            res.append(right[j]); j += 1\n    return res + left[i:] + right[j:]`;
      case "javascript":
        return `function sortArray(nums) {\n  if (nums.length <= 1) return nums;\n  const mid = Math.floor(nums.length / 2);\n  const left = sortArray(nums.slice(0, mid));\n  const right = sortArray(nums.slice(mid));\n  const res = [];\n  let i = 0, j = 0;\n  while (i < left.length && j < right.length) {\n    res.push(left[i] <= right[j] ? left[i++] : right[j++]);\n  }\n  return [...res, ...left.slice(i), ...right.slice(j)];\n}`;
    }
  }

  if (isMax) {
    switch (lang) {
      case "java":
        return `public class Solution {\n  public static int findMax(int[] nums) {\n    int max = nums[0];\n    for (int i = 1; i < nums.length; i++) {\n      if (nums[i] > max) max = nums[i];\n    }\n    return max;\n  }\n}`;
      case "cpp":
        return `#include <vector>\nusing namespace std;\n\nint findMax(const vector<int>& nums) {\n  int best = nums[0];\n  for (size_t i = 1; i < nums.size(); i++) {\n    if (nums[i] > best) best = nums[i];\n  }\n  return best;\n}`;
      case "c":
        return `int findMax(const int nums[], int n) {\n  int best = nums[0];\n  for (int i = 1; i < n; i++) {\n    if (nums[i] > best) best = nums[i];\n  }\n  return best;\n}`;
      case "python":
        return `def solve(nums):\n    if not nums:\n        return None\n    best = nums[0]\n    for val in nums[1:]:\n        if val > best:\n            best = val\n    return best`;
      case "javascript":
        return `function findMax(nums) {\n  if (!nums.length) return null;\n  let max = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    if (nums[i] > max) max = nums[i];\n  }\n  return max;\n}`;
    }
  }

  return `// Reference solution (${LANGUAGE_OPTIONS.find((l) => l.value === lang)?.label ?? lang})\n// Original reference (${problem.language}):\n${problem.solutionCode}`;
}

export function CodingLab({ problems }: CodingLabProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const problem = problems[activeIdx];
  const [languageByProblem, setLanguageByProblem] = useState<
    Record<string, IdeLanguage>
  >({});
  const activeLanguage: IdeLanguage =
    (problem ? languageByProblem[problem.id] : undefined) ??
    problem?.language ??
    "python";

  const [codeByKey, setCodeByKey] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    problems.forEach((p) => {
      init[`${p.id}:${p.language}`] = p.starterCode;
    });
    return init;
  });
  const [evalResult, setEvalResult] = useState<EvalResult | null>(null);
  const [outputTab, setOutputTab] = useState<"tests" | "trace" | "solution">(
    "tests"
  );
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const codeKey = problem ? `${problem.id}:${activeLanguage}` : "";
  const currentCode =
    (codeKey ? codeByKey[codeKey] : undefined) ??
    getStarterTemplate(problem, activeLanguage);
  const lineNumbers = useMemo(() => {
    const count = currentCode.split("\n").length;
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [currentCode]);

  if (!problems || problems.length === 0 || !problem) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center dark:border-stone-700 dark:bg-stone-900">
        <Code2 className="mx-auto mb-3 h-8 w-8 text-stone-400 dark:text-stone-500" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
          No Coding Problems Generated for This Material
        </h3>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
          Coding Lab automatically activates when your uploaded notes cover
          programming, algorithms, or data structures.
        </p>
      </div>
    );
  }

  const lineCount = lineNumbers.length;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated =
        currentCode.substring(0, start) + "  " + currentCode.substring(end);
      setCodeByKey((prev) => ({ ...prev, [codeKey]: updated }));
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handleRunCode = async (targetTab: "tests" | "trace") => {
    if (isRunning) return;
    setIsRunning(true);
    setError(null);
    setOutputTab(targetTab);

    try {
      const res = await fetch("/api/code-eval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemTitle: problem.title,
          problemPrompt: problem.prompt,
          language: activeLanguage,
          userCode: currentCode,
          testCases: problem.testCases,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to run code.");
        return;
      }
      setEvalResult(data.evaluation);
    } catch {
      setError("Network error while evaluating code.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Problem Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="flex flex-wrap items-center gap-2">
          {problems.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActiveIdx(idx);
                setEvalResult(null);
                setError(null);
                setOutputTab("tests");
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                idx === activeIdx
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
              }`}
            >
              Problem {idx + 1}: {p.difficulty}
            </button>
          ))}
        </div>
        <span className="rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-stone-700 uppercase dark:bg-stone-800 dark:text-stone-300">
          {LANGUAGE_OPTIONS.find((l) => l.value === activeLanguage)?.label ??
            activeLanguage}
        </span>
      </div>

      {/* Problem Prompt */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          {problem.title}
        </h2>
        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          {problem.prompt}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {problem.testCases.map((tc, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-stone-200 bg-stone-50 p-3 font-mono text-xs dark:border-stone-700 dark:bg-stone-800/70"
            >
              <div className="text-[10px] font-semibold text-stone-500 uppercase dark:text-stone-400">
                Sample Test Case {idx + 1}
              </div>
              <div className="mt-1 text-stone-800 dark:text-stone-200">
                <strong>In:</strong> {tc.input}
              </div>
              <div className="text-emerald-800 dark:text-emerald-400">
                <strong>Expected:</strong> {tc.expectedOutput}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Code Editor */}
      <div className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-950 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-stone-300">
            <Terminal className="h-4 w-4 text-indigo-400" />
            <span>Interactive IDE</span>
            <label htmlFor="coding-lab-language" className="sr-only">
              Programming language
            </label>
            <select
              id="coding-lab-language"
              value={activeLanguage}
              onChange={(e) => {
                const nextLang = e.target.value as IdeLanguage;
                setLanguageByProblem((prev) => ({
                  ...prev,
                  [problem.id]: nextLang,
                }));
                setEvalResult(null);
                setError(null);
              }}
              className="rounded-lg border border-stone-700 bg-stone-800 px-2 py-1 text-xs font-semibold text-stone-100 focus:border-indigo-500 focus:outline-none"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCodeByKey((prev) => ({
                  ...prev,
                  [codeKey]: getStarterTemplate(problem, activeLanguage),
                }))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-xs font-medium text-stone-300 hover:bg-stone-800"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setOutputTab("solution")}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-stone-800"
            >
              <Eye className="h-3 w-3" />
              <span>Solution</span>
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunCode("trace")}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-950 px-3 py-1 text-xs font-semibold text-indigo-200 hover:bg-indigo-900 disabled:opacity-50"
            >
              <ListTree className="h-3.5 w-3.5" />
              <span>Step Trace</span>
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunCode("tests")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Run &amp; Test</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex">
          {/* Line Numbers */}
          <div
            aria-hidden="true"
            className="select-none border-r border-stone-800 bg-stone-900/60 px-3 py-4 text-right font-mono text-xs leading-6 text-stone-500"
          >
            {lineNumbers.map((num) => (
              <div key={num}>{num}</div>
            ))}
          </div>
          <textarea
            aria-label="Code editor"
            value={currentCode}
            onChange={(e) =>
              setCodeByKey((prev) => ({
                ...prev,
                [codeKey]: e.target.value,
              }))
            }
            onKeyDown={handleKeyDown}
            spellCheck={false}
            rows={Math.max(10, lineCount)}
            className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-6 text-stone-100 focus:outline-none"
          />
        </div>
      </div>

      {/* Output / Test Results / Step-by-Step Trace / Solution */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
          <button
            type="button"
            onClick={() => setOutputTab("tests")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              outputTab === "tests"
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            Test Cases &amp; Output
          </button>
          <button
            type="button"
            onClick={() => setOutputTab("trace")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              outputTab === "trace"
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            Step-by-Step Trace
          </button>
          <button
            type="button"
            onClick={() => setOutputTab("solution")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              outputTab === "solution"
                ? "bg-indigo-600 text-white"
                : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
            }`}
          >
            Reference Solution
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {outputTab === "tests" && (
          <div>
            {!evalResult ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Click <strong>Run &amp; Test</strong> above to execute your code
                against the test cases.
              </p>
            ) : (
              <div className="space-y-3">
                {evalResult.syntaxError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 font-mono text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    <strong>Syntax / Compile Error:</strong>{" "}
                    {evalResult.syntaxError}
                  </div>
                )}
                {evalResult.results.map((r, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 text-xs ${
                      r.passed
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "border-red-200 bg-red-50/70 text-red-950 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      {r.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                      )}
                      <span>
                        Test Case {idx + 1}: {r.passed ? "PASSED" : "FAILED"}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-0.5 font-mono text-[11px]">
                      <div>Input: {r.input}</div>
                      <div>Expected: {r.expectedOutput}</div>
                      <div>Actual: {r.actualOutput}</div>
                    </div>
                    <p className="mt-1.5 text-xs opacity-90">{r.feedback}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {outputTab === "trace" && (
          <div>
            {!evalResult || evalResult.stepByStepTrace.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Click <strong>Step Trace</strong> above to inspect your code
                line-by-line with variable states.
              </p>
            ) : (
              <div className="space-y-2.5">
                {evalResult.stepByStepTrace.map((st) => (
                  <div
                    key={st.step}
                    className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs dark:border-stone-700 dark:bg-stone-800/70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300">
                        Step {st.step}
                      </span>
                      <code className="font-mono text-stone-900 dark:text-stone-100">
                        {st.codeLine}
                      </code>
                    </div>
                    <div className="mt-1.5 font-mono text-[11px] text-emerald-800 dark:text-emerald-400">
                      State: {st.variables}
                    </div>
                    <p className="mt-1 text-stone-600 dark:text-stone-300">{st.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {outputTab === "solution" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>
                Showing reference solution in{" "}
                <strong className="text-stone-900 dark:text-stone-100">
                  {LANGUAGE_OPTIONS.find((l) => l.value === activeLanguage)?.label ??
                    activeLanguage}
                </strong>
              </span>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-stone-900 p-4 font-mono text-xs leading-relaxed text-emerald-300 dark:border dark:border-stone-800">
              {getReferenceSolution(problem, activeLanguage)}
            </pre>
            {problem.stepByStepTrace.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-4 dark:border-stone-700 dark:bg-stone-800/70">
                <div className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                  Solution Step-by-Step Trace
                </div>
                {problem.stepByStepTrace.map((line, i) => (
                  <div key={i} className="font-mono text-xs text-stone-700 dark:text-stone-300">
                    • {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
