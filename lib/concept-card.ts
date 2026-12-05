import type { VisualizationPayload } from "./tutor-schema";

export interface TraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  value: number;
  decision: string;
}

export const CONCEPT_CARD = {
  title: "Binary Search",
  objective:
    "Explain how Binary Search works on a sorted array, trace changes to search boundaries, and identify the target position.",
  notes: [
    "Binary Search finds an element in a sorted collection by repeatedly dividing the search range into two halves rather than checking each element one by one.",
    "Initialise low to the first index and high to the last index.",
    "mid = floor((low + high) / 2).",
    "If array[mid] equals target, found.",
    "If array[mid] is smaller than target, search right half: low = mid + 1.",
    "If array[mid] is greater than target, search left half: high = mid - 1.",
    "Repeat while low <= high. If low > high, target is absent.",
    "Input must be sorted ascending; indexing starts at zero; each iteration eliminates approximately half the remaining range.",
    "Time complexity: O(log n). Iterative auxiliary space: O(1).",
    "The card assumes all elements are distinct.",
  ],
  problem: {
    array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
    target: 31,
    requiredElements: [
      "Initial low and high",
      "Mid index and array[mid] every iteration",
      "How low or high changes after each comparison",
      "Final index",
      "Number of middle elements inspected",
    ],
  },
  referenceTrace: [
    {
      iteration: 1,
      low: 0,
      high: 8,
      mid: 4,
      value: 23,
      decision: "31 is greater; low = 5",
    },
    {
      iteration: 2,
      low: 5,
      high: 8,
      mid: 6,
      value: 38,
      decision: "31 is smaller; high = 5",
    },
    {
      iteration: 3,
      low: 5,
      high: 5,
      mid: 5,
      value: 31,
      decision: "Target found",
    },
  ] satisfies TraceStep[],
  finalResult: {
    target: 31,
    index: 5,
    inspectedCount: 3,
    status: "successful",
  },
  referenceSolutionText:
    "Start with low = 0 and high = 8. Iteration 1: mid = floor((0 + 8) / 2) = 4, array[4] = 23. Since 23 < 31, search the right half by setting low = 5. Iteration 2: mid = floor((5 + 8) / 2) = 6, array[6] = 38. Since 38 > 31, search the left half by setting high = 5. Iteration 3: mid = floor((5 + 5) / 2) = 5, array[5] = 31, which matches the target. Target 31 is found at index 5 after inspecting 3 middle elements.",
} as const;

export const BINARY_SEARCH_SOLUTION_VISUALIZATION: VisualizationPayload = {
  title: "Binary Search Step-by-Step Trace (Target: 31)",
  mode: "both",
  arraySteps: [
    {
      stepNumber: 1,
      label: "Initialise: low = 0, high = 8. Compute mid = floor((0+8)/2) = 4 → array[4] = 23",
      array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
      low: 0,
      high: 8,
      mid: 4,
      activeIndices: [4],
      eliminatedIndices: [],
    },
    {
      stepNumber: 2,
      label: "23 < 31: Eliminate left half (0..4). Set low = 5, high = 8. Compute mid = 6 → array[6] = 38",
      array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
      low: 5,
      high: 8,
      mid: 6,
      activeIndices: [6],
      eliminatedIndices: [0, 1, 2, 3, 4],
    },
    {
      stepNumber: 3,
      label: "38 > 31: Eliminate right half (6..8). Set low = 5, high = 5. Compute mid = 5 → array[5] = 31",
      array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
      low: 5,
      high: 5,
      mid: 5,
      activeIndices: [5],
      foundIndex: 5,
      eliminatedIndices: [0, 1, 2, 3, 4, 6, 7, 8],
    },
  ],
  flowchart: {
    nodes: [
      { id: "start", label: "Init low = 0, high = n - 1", kind: "start" },
      { id: "loop", label: "Is low <= high?", kind: "decision" },
      { id: "mid", label: "mid = floor((low + high) / 2)", kind: "process" },
      { id: "cmp", label: "Compare array[mid] vs target", kind: "decision" },
      { id: "right", label: "low = mid + 1 (search right)", kind: "process" },
      { id: "left", label: "high = mid - 1 (search left)", kind: "process" },
      { id: "found", label: "Target Found at mid!", kind: "end", active: true },
    ],
    edges: [
      { from: "start", to: "loop" },
      { from: "loop", to: "mid", label: "Yes" },
      { from: "mid", to: "cmp" },
      { from: "cmp", to: "found", label: "== target" },
      { from: "cmp", to: "right", label: "< target" },
      { from: "cmp", to: "left", label: "> target" },
      { from: "right", to: "loop" },
      { from: "left", to: "loop" },
    ],
  },
};
