import { CONCEPT_CARD } from "@/lib/concept-card";
import type { Lesson } from "@/types/visualmind";

export const BINARY_SEARCH_LESSON: Lesson = {
  id: "lesson-binary-search-official",
  title: "Binary Search on a Sorted Array",
  subject: "Computer Science — Searching Algorithms",
  concepts: [
    {
      id: "concept-binary-search",
      title: "Binary Search",
      description:
        "Locate a target value in a sorted array by repeatedly halving the search range using low, high, and mid boundaries.",
      estimatedTime: "4 min",
      visualizationType: "Animated Array & Pointers",
      learningObjectives: [
        CONCEPT_CARD.objective,
        "Trace low, high, and mid updates across every iteration.",
        "Distinguish Binary Search (searching) from sorting algorithms.",
      ],
      sourceEvidence: [
        "Initialise low to 0 and high to n - 1.",
        "mid = floor((low + high) / 2).",
        "Time complexity O(log n), iterative auxiliary space O(1).",
      ],
    },
  ],
  scenes: [
    {
      id: "scene-binary-search-31",
      title: "Locating Target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]",
      narration:
        "Watch how Binary Search eliminates half the remaining elements on every comparison.",
      visualType: "binary-search-array",
      steps: [
        {
          id: "step-0-init",
          action: "Initialise Boundaries",
          caption: "Initialise low = 0 and high = 8 across all 9 sorted elements.",
          visualState: {
            array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
            target: 31,
            low: 0,
            high: 8,
            mid: null,
            eliminatedIndices: [],
            foundIndex: null,
            inspectedCount: 0,
          },
          explanation:
            "Before inspecting any element, the full sorted array from index 0 to index 8 is in play.",
          checkpointQuestion:
            "With low = 0 and high = 8, which index does mid = floor((0 + 8) / 2) inspect first?",
          checkpointOptions: [
            "Index 4 (value 23)",
            "Index 3 (value 17)",
            "Index 5 (value 31)",
          ],
          correctOptionIndex: 0,
        },
        {
          id: "step-1-iter1",
          action: "Iteration 1: Inspect mid = 4",
          caption: "mid = floor((0 + 8) / 2) = 4 → array[4] = 23. Since 23 < 31, eliminate indices 0..4 and set low = 5.",
          visualState: {
            array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
            target: 31,
            low: 5,
            high: 8,
            mid: 4,
            eliminatedIndices: [0, 1, 2, 3, 4],
            foundIndex: null,
            comparison: "23 < 31 → search right half (low = 5)",
            inspectedCount: 1,
          },
          explanation:
            "Because the array is sorted ascending and array[4] = 23 is smaller than 31, 31 cannot be at index 4 or to its left.",
          checkpointQuestion:
            "Now low = 5 and high = 8. What is the next midpoint and how does it compare to 31?",
          checkpointOptions: [
            "mid = 6 (array[6] = 38), which is greater than 31",
            "mid = 7 (array[7] = 42), which is greater than 31",
            "mid = 5 (array[5] = 31), target found immediately",
          ],
          correctOptionIndex: 0,
        },
        {
          id: "step-2-iter2",
          action: "Iteration 2: Inspect mid = 6",
          caption: "mid = floor((5 + 8) / 2) = 6 → array[6] = 38. Since 38 > 31, eliminate indices 6..8 and set high = 5.",
          visualState: {
            array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
            target: 31,
            low: 5,
            high: 5,
            mid: 6,
            eliminatedIndices: [0, 1, 2, 3, 4, 6, 7, 8],
            foundIndex: null,
            comparison: "38 > 31 → search left half (high = 5)",
            inspectedCount: 2,
          },
          explanation:
            "Since 38 is greater than 31, everything from index 6 to 8 is eliminated. Only index 5 remains (low = 5, high = 5).",
          checkpointQuestion:
            "With low = 5 and high = 5, what happens in Iteration 3?",
          checkpointOptions: [
            "mid = 5, array[5] = 31 equals target — found at index 5 after 3 inspections",
            "Loop terminates because low == high without checking index 5",
          ],
          correctOptionIndex: 0,
        },
        {
          id: "step-3-found",
          action: "Iteration 3: Target Found!",
          caption: "mid = floor((5 + 5) / 2) = 5 → array[5] = 31. Target 31 found at index 5 after 3 middle elements inspected.",
          visualState: {
            array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
            target: 31,
            low: 5,
            high: 5,
            mid: 5,
            eliminatedIndices: [0, 1, 2, 3, 4, 6, 7, 8],
            foundIndex: 5,
            comparison: "31 == 31 → Target found!",
            inspectedCount: 3,
          },
          explanation:
            "Target 31 is located at index 5 in 3 middle-element inspections (mid sequence: 4, 6, 5).",
        },
      ],
    },
  ],
  practiceMcqs: [
    {
      id: "mcq-bs-1",
      question:
        "In Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] with low = 0 and high = 8, which index is inspected first?",
      options: ["Index 4 (value 23)", "Index 3 (value 17)", "Index 5 (value 31)"],
      correctIndex: 0,
      explanation:
        "mid = floor((0 + 8) / 2) = 4, and array[4] = 23.",
    },
    {
      id: "mcq-bs-2",
      question:
        "After seeing array[4] = 23 < 31, how must the search boundaries update?",
      options: [
        "Set low = mid + 1 = 5 (keep high = 8)",
        "Set high = mid - 1 = 3 (keep low = 0)",
        "Set low = mid = 4",
      ],
      correctIndex: 0,
      explanation:
        "Since 23 < 31, 31 can only be in the right half, so we exclude mid by setting low = mid + 1 = 5.",
    },
    {
      id: "mcq-bs-3",
      question:
        "How many middle elements are inspected in total to find 31?",
      options: ["3 middle elements (mid = 4, 6, 5)", "6 elements", "2 middle elements"],
      correctIndex: 0,
      explanation:
        "Binary Search inspects array[4]=23, array[6]=38, and array[5]=31 — 3 middle elements in total.",
    },
  ],
  codingProblems: [
    {
      id: "code-bs-1",
      title: "Implement Iterative Binary Search",
      difficulty: "Medium",
      language: "java",
      prompt:
        "Write a method `binarySearch(int[] arr, int target)` that returns the 0-based index of `target` in a sorted array `arr`, or `-1` if absent.",
      starterCode: `public class Main {\n  public static int binarySearch(int[] arr, int target) {\n    int low = 0, high = arr.length - 1;\n    // Write your loop here\n    return -1;\n  }\n  public static void main(String[] args) {\n    int[] arr = {3, 8, 12, 17, 23, 31, 38, 42, 56};\n    System.out.println(binarySearch(arr, 31));\n  }\n}`,
      testCases: [
        {
          input: "arr = [3, 8, 12, 17, 23, 31, 38, 42, 56], target = 31",
          expectedOutput: "5",
          explanation: "Mid sequence 4 -> 6 -> 5 finds 31 at index 5.",
        },
        {
          input: "arr = [3, 8, 12, 17, 23, 31, 38, 42, 56], target = 20",
          expectedOutput: "-1",
          explanation: "Target 20 is absent; loop ends when low > high.",
        },
      ],
      solutionCode: `public class Main {\n  public static int binarySearch(int[] arr, int target) {\n    int low = 0, high = arr.length - 1;\n    while (low <= high) {\n      int mid = low + (high - low) / 2;\n      if (arr[mid] == target) return mid;\n      if (arr[mid] < target) low = mid + 1;\n      else high = mid - 1;\n    }\n    return -1;\n  }\n  public static void main(String[] args) {\n    int[] arr = {3, 8, 12, 17, 23, 31, 38, 42, 56};\n    System.out.println(binarySearch(arr, 31));\n  }\n}`,
      stepByStepTrace: [
        "Init: low = 0, high = 8",
        "Iter 1: mid = 4, arr[4] = 23 < 31 -> low = 5",
        "Iter 2: mid = 6, arr[6] = 38 > 31 -> high = 5",
        "Iter 3: mid = 5, arr[5] = 31 == 31 -> return 5",
      ],
    },
  ],
};
