import type { CustomProblem } from "@/lib/tutor-schema";
import type { KnowledgeGraph } from "@/lib/ai/socratic-schema";

export interface VisualBlockItem {
  id?: string;
  label: string;
  value: string;
  state: "normal" | "active" | "highlight" | "immutable" | "dimmed";
}

export interface VisualNestedContainer {
  id: string;
  title: string;
  subtitle?: string;
  tone?: "neutral" | "indigo" | "amber" | "emerald";
  items: VisualBlockItem[];
}

export interface VisualContainer {
  id: string;
  title: string;
  subtitle?: string;
  tone?: "neutral" | "indigo" | "amber" | "emerald";
  items: VisualBlockItem[];
  nested?: VisualNestedContainer[];
}

export interface VisualPointer {
  from: string;
  to: string;
  label?: string;
}

export interface VisualStep {
  id: string;
  action: string;
  caption: string;
  visualState: {
    array?: number[];
    target?: number;
    low?: number;
    high?: number;
    mid?: number | null;
    eliminatedIndices?: number[];
    foundIndex?: number | null;
    comparison?: string;
    inspectedCount?: number;
    blocks?: VisualBlockItem[];
    containers?: VisualContainer[];
    pointers?: VisualPointer[];
    exampleCode?: string;
  };
  explanation: string;
  checkpointQuestion?: string;
  checkpointOptions?: string[];
  correctOptionIndex?: number;
}

export interface VisualScene {
  id: string;
  title: string;
  narration: string;
  visualType: "binary-search-array" | string;
  steps: VisualStep[];
}

export interface Concept {
  id: string;
  title: string;
  description: string;
  deepExplanation?: string;
  sourceLocation?: string;
  estimatedTime: string;
  visualizationType: string;
  difficulty?: string;
  learningObjectives: string[];
  sourceEvidence: string[];
}

export interface PracticeMcq {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CodingTestCase {
  input: string;
  expectedOutput: string;
  explanation?: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Challenger";
  language: "java" | "javascript" | "python" | "c" | "cpp";
  prompt: string;
  starterCode: string;
  testCases: CodingTestCase[];
  solutionCode: string;
  stepByStepTrace: string[];
}

export interface Lesson {
  id: string;
  title: string;
  subject: string;
  openingQuestion?: string;
  concepts: Concept[];
  scenes: VisualScene[];
  practiceProblem?: CustomProblem;
  practiceMcqs?: PracticeMcq[];
  codingProblems?: CodingProblem[];
  knowledgeGraph?: KnowledgeGraph;
}
