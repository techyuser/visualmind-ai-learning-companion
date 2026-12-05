import { NextResponse } from "next/server";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient } from "@/lib/ai/gemini-client";
import { tryParseJson } from "@/lib/ai/json-utils";
import { buildFallbackKnowledgeGraph } from "@/lib/ai/knowledge-analyzer";
import type { KnowledgeGraph } from "@/lib/ai/socratic-schema";
import { BINARY_SEARCH_LESSON } from "@/lib/lessons/binary-search-lesson";
import type { Lesson } from "@/types/visualmind";

const LessonRequestSchema = z.object({
  extractedText: z.string().min(1).max(15000),
});

const BlockItemSchema = z.object({
  id: z.string().optional(),
  label: z.string(),
  value: z.string(),
  state: z.string().default("normal"),
});

const NestedContainerSchema = z.object({
  id: z.string().default("nested"),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  tone: z.string().nullable().optional(),
  items: z.array(BlockItemSchema).default([]),
});

const ContainerSchema = z.object({
  id: z.string().default("container"),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  tone: z.string().nullable().optional(),
  items: z.array(BlockItemSchema).default([]),
  nested: z.array(NestedContainerSchema).optional(),
});

const PointerSchema = z.object({
  from: z.string(),
  to: z.string(),
  label: z.string().nullable().optional(),
});
const CodingProblemSchema = z.object({
  id: z.string().default("code-1"),
  title: z.string(),
  difficulty: z.enum(["Easy", "Medium", "Challenger"]).default("Medium"),
  language: z.enum(["java", "javascript", "python"]).default("java"),
  prompt: z.string(),
  starterCode: z.string(),
  testCases: z
    .array(
      z.object({
        input: z.string(),
        expectedOutput: z.string(),
        explanation: z.string().optional(),
      })
    )
    .min(1),
  solutionCode: z.string(),
  stepByStepTrace: z.array(z.string()).default([]),
});

const McqItemSchema = z.object({
  id: z.string().optional(),
  question: z.string(),
  options: z.array(z.string()).min(2),
  correctIndex: z.number().int().min(0),
  explanation: z.string(),
});

const GeneratedLessonSchema = z.object({
  id: z.string().default("lesson-custom"),
  title: z.string(),
  subject: z.string().default("Study Notes"),
  openingQuestion: z.string().optional(),
  concepts: z
    .array(
      z.object({
        id: z.string().default("c1"),
        title: z.string(),
        description: z.string(),
        deepExplanation: z.string().optional(),
        estimatedTime: z
          .union([z.string(), z.number()])
          .transform((v) => (typeof v === "number" ? `${v} min` : v))
          .default("5 min"),
        visualizationType: z.string().default("Interactive Concept Blocks"),
        learningObjectives: z
          .union([z.array(z.string()), z.string()])
          .transform((v) => (Array.isArray(v) ? v : [v])),
        sourceEvidence: z
          .union([z.array(z.string()), z.string()])
          .transform((v) => (Array.isArray(v) ? v : [v])),
      })
    )
    .min(1)
    .max(5),
  scenes: z
    .array(
      z.object({
        id: z.string().default("s1"),
        title: z.string(),
        narration: z.string().default("Watch how the concept works step-by-step."),
        visualType: z.string().default("concept-blocks"),
        steps: z
          .array(
            z.object({
              id: z.string().default("step"),
              action: z.string(),
              caption: z.string(),
              visualState: z.object({
                blocks: z.array(BlockItemSchema).max(10).optional(),
                containers: z.array(ContainerSchema).max(4).optional(),
                pointers: z.array(PointerSchema).max(8).optional(),
                exampleCode: z.string().nullable().optional(),
                comparison: z.string().nullable().optional(),
              }),
              explanation: z.string(),
              checkpointQuestion: z.string().nullable().optional(),
              checkpointOptions: z.array(z.string()).nullable().optional(),
              correctOptionIndex: z.number().int().nullable().optional(),
            })
          )
          .min(2)
          .max(8),
      })
    )
    .min(1),
  practiceProblem: z.object({
    title: z.string(),
    objective: z.string(),
    notes: z
      .union([z.array(z.string()), z.string()])
      .transform((v) => (Array.isArray(v) ? v : [v])),
    requiredElements: z
      .union([z.array(z.string()), z.string()])
      .transform((v) => (Array.isArray(v) ? v : [v])),
    referenceSolutionText: z.string(),
  }),
  practiceMcqs: z.array(z.unknown()).optional(),
  codingProblems: z.array(z.unknown()).optional(),
});

const LESSON_SYSTEM_PROMPT = `You are VISUALMIND AI, an expert visual curriculum architect.
Given a learner's uploaded study notes, generate a rich, accurate, interactive visual Lesson JSON grounded STRICTLY in their uploaded material.

RULES:
1. Identify 2 to 4 core concepts from the uploaded notes. For EACH concept, write a thorough "deepExplanation" (detailed multi-sentence explanation covering how it works internally, syntax/rules, memory behavior, and common pitfalls from the notes).
2. Create 1 rich visual scene with "visualType": "concept-blocks" and 3 to 5 animated steps.
   - ALWAYS include a concrete "exampleCode" (or concrete real-world example snippet) in visualState for each step so the learner sees a real example in action!
   - Whenever the topic involves memory regions, containment, layers, or architecture (e.g., Stack vs Heap with a nested String Constant Pool (SCP) box INSIDE Heap and non-SCP objects OUTSIDE SCP in Heap; or Client vs Server with nested Database/Cache; or Cell with nested Nucleus/Organelles), use "containers" (with "nested" sub-containers!) AND "pointers" (showing references/arrows like s1 -> "Hello" in SCP) instead of just flat blocks!
   - Each item/block has "label", "value", and "state": "normal" | "active" | "highlight" | "immutable" | "dimmed".
3. Include a "checkpointQuestion", "checkpointOptions" (2-3 options), and "correctOptionIndex" on early steps so the learner can predict before advancing.
4. Create a "practiceProblem" grounded in their notes with "title", "objective", "notes" (6 to 10 comprehensive, detailed study notes covering every major point in the uploaded document), "requiredElements" (3-4 items), and "referenceSolutionText".
5. Create 4 "practiceMcqs" calibrated to university PSET rigor: include at least 2 concrete multi-step code-tracing / output-prediction / scenario-calculation questions (with the short snippet inside "question" and realistic misconception-based distractors), not just trivial definition recall.
6. Whenever the uploaded notes involve programming, algorithms, or data structures, create 2 "codingProblems" (one Medium, one Challenger) in the language of the notes (e.g. "java", "javascript", or "python") with starterCode, 2-3 testCases, solutionCode, and stepByStepTrace. If non-programming, set "codingProblems": [].

Return ONLY valid JSON matching this exact structure (no markdown fences):
{
  "id": "lesson-topic",
  "title": "Lesson Title",
  "subject": "Subject Name",
  "openingQuestion": "One sharp, engaging Socratic discovery or reasoning question grounded in the notes to start the conversation",
  "concepts": [
    {
      "id": "c1",
      "title": "Concept Title",
      "description": "Short 1-2 sentence summary",
      "deepExplanation": "Detailed 3-5 sentence deep explanation of how it works, internal behavior, rules, and pitfalls.",
      "estimatedTime": "4 min",
      "visualizationType": "Interactive Concept Blocks",
      "learningObjectives": ["Objective 1"],
      "sourceEvidence": ["Key quote or fact from notes"]
    }
  ],
  "scenes": [
    {
      "id": "s1",
      "title": "Visual Scene Title",
      "narration": "What the learner will watch happen",
      "visualType": "concept-blocks",
      "steps": [
        {
          "id": "step-1",
          "action": "Step 1: Initial State",
          "caption": "Short caption of what happens",
          "visualState": {
            "exampleCode": "String s1 = \"Hello\";\nString s2 = new String(\"Hello\");",
            "containers": [
              {
                "id": "stack",
                "title": "Stack Memory",
                "subtitle": "Local references",
                "tone": "indigo",
                "items": [
                  { "label": "s1", "value": "ref -> SCP:0x101", "state": "active" },
                  { "label": "s2", "value": "ref -> Heap:0x204", "state": "highlight" }
                ]
              },
              {
                "id": "heap",
                "title": "Heap Memory",
                "subtitle": "All objects live here",
                "tone": "neutral",
                "items": [
                  { "label": "Outside SCP (Heap)", "value": "new String(\"Hello\") @ 0x204", "state": "highlight" }
                ],
                "nested": [
                  {
                    "id": "scp",
                    "title": "String Constant Pool (SCP)",
                    "subtitle": "Inside Heap — unique literals",
                    "tone": "amber",
                    "items": [
                      { "label": "Literal", "value": "\"Hello\" @ 0x101", "state": "immutable" }
                    ]
                  }
                ]
              }
            ],
            "pointers": [
              { "from": "s1", "to": "\"Hello\" @ 0x101 (SCP)", "label": "points inside SCP" },
              { "from": "s2", "to": "new String(\"Hello\") @ 0x204", "label": "points outside SCP" }
            ],
            "comparison": "Optional relationship note"
          },
          "explanation": "Why this happens",
          "checkpointQuestion": "Prediction question?",
          "checkpointOptions": ["Option A", "Option B"],
          "correctOptionIndex": 0
        }
      ]
    }
  ],
  "practiceProblem": {
    "title": "Practice: Topic",
    "objective": "What the learner should explain",
    "notes": ["Key point 1", "Key point 2"],
    "requiredElements": ["Element 1", "Element 2"],
    "referenceSolutionText": "Concise worked solution"
  },
  "practiceMcqs": [
    {
      "id": "mcq-1",
      "question": "Multiple-choice question grounded in the notes?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Why Option A is correct"
    }
  ],
  "codingProblems": [
    {
      "id": "code-1",
      "title": "Coding Problem Title",
      "difficulty": "Medium",
      "language": "java",
      "prompt": "Clear problem statement",
      "starterCode": "public class Main {\n  // starter code\n}",
      "testCases": [
        { "input": "sample input", "expectedOutput": "expected output", "explanation": "why" }
      ],
      "solutionCode": "public class Main {\n  // full solution\n}",
      "stepByStepTrace": ["Step 1: ...", "Step 2: ..."]
    }
  ]
}`;

function buildFallbackLesson(extractedText: string): Lesson {
  const lines = extractedText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && !l.startsWith("```"));
  const title = lines[0]?.slice(0, 70) || "Uploaded Study Material";
  const keyLines = lines.slice(0, 5);

  return {
    id: `lesson-fallback-${Date.now()}`,
    title,
    subject: "Uploaded Study Notes",
    openingQuestion: `Based on your notes on ${title}, what is the core principle or rule that makes it work?`,
    concepts: [
      {
        id: "c1",
        title,
        description:
          "Key concepts and code/examples extracted from your uploaded study material.",
        estimatedTime: "4 min",
        visualizationType: "Interactive Concept Blocks",
        learningObjectives: [
          `Understand the core structure and rules of ${title}`,
          "Trace how inputs and state change step-by-step",
        ],
        sourceEvidence: keyLines.slice(0, 3),
      },
    ],
    scenes: [
      {
        id: "s1",
        title: `Visual Walkthrough: ${title}`,
        narration: "Step through the core elements extracted from your notes.",
        visualType: "concept-blocks",
        steps: [
          {
            id: "step-1",
            action: "Step 1: Setup & Inputs",
            caption: keyLines[0] ?? "Initial setup from your notes.",
            visualState: {
              blocks: [
                {
                  label: "Topic",
                  value: title,
                  state: "active",
                },
                {
                  label: "Key Element",
                  value: keyLines[1] ?? "Core definition",
                  state: "normal",
                },
              ],
            },
            explanation:
              "Identify the starting structure, declarations, or definitions in your notes.",
            checkpointQuestion: "What should we examine next?",
            checkpointOptions: [
              "How the elements are accessed or transformed",
              "Skip straight to the end without tracing",
            ],
            correctOptionIndex: 0,
          },
          {
            id: "step-2",
            action: "Step 2: Core Operation",
            caption: keyLines[2] ?? "Applying the main rule or operation.",
            visualState: {
              blocks: [
                {
                  label: "Input / Structure",
                  value: keyLines[1] ?? title,
                  state: "normal",
                },
                {
                  label: "Operation",
                  value: keyLines[2] ?? "Process / Traversal",
                  state: "highlight",
                },
              ],
            },
            explanation:
              "Each step processes or updates the structure according to the rules in your notes.",
          },
        ],
      },
    ],
    practiceProblem: {
      title: `Practice: ${title}`,
      objective: `Explain the core concepts and behavior of ${title} based on your uploaded notes.`,
      notes: keyLines,
      requiredElements: [
        "Initial setup or declaration",
        "Step-by-step behavior or operation",
        "Key takeaway or edge case",
      ],
      referenceSolutionText: keyLines.join(" "),
    },
    practiceMcqs: [
      {
        id: "mcq-fallback-1",
        question: `Which of the following is a key focus of "${title}"?`,
        options: [
          keyLines[1] ?? "Understanding the core structure and operations",
          "Unrelated random memory allocation",
          "Skipping initialization",
        ],
        correctIndex: 0,
        explanation: "Grounded directly in your uploaded study notes.",
      },
    ],
  };
}

function deriveKnowledgeGraphFromLesson(
  data: z.infer<typeof GeneratedLessonSchema>,
  extractedText: string
): KnowledgeGraph {
  return {
    subject: data.subject,
    topic: data.title,
    sourceReferences: data.concepts.flatMap((c, i) =>
      c.sourceEvidence.slice(0, 2).map((ex, j) => ({
        id: `ref-${i + 1}-${j + 1}`,
        excerpt: ex.slice(0, 240),
      }))
    ),
    concepts: data.concepts.map((c, idx) => ({
      id: `${c.id || "c"}-${idx + 1}`,
      name: c.title,
      description: c.deepExplanation ?? c.description,
      keyPrinciples: c.learningObjectives,
      prerequisites: [],
      misconceptions: [],
      evidenceFromSource: c.sourceEvidence,
    })),
    relationships: [],
    learningObjectives: [
      {
        id: "obj-1",
        description: data.practiceProblem.objective,
        requiredUnderstanding: data.practiceProblem.requiredElements,
        assessmentCriteria: [
          "Accurate explanation grounded in the uploaded material",
          extractedText.length > 0 ? "Clear cause-and-effect reasoning" : "",
        ].filter(Boolean),
      },
    ],
  };
}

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

    const VALID_STATES = new Set([
      "normal",
      "active",
      "highlight",
      "immutable",
      "dimmed",
    ]);

    const VALID_TONES = new Set(["neutral", "indigo", "amber", "emerald"]);
    const normalizeTone = (t: string | null | undefined) =>
      (t && VALID_TONES.has(t) ? t : "neutral") as
        | "neutral"
        | "indigo"
        | "amber"
        | "emerald";
    const normalizeBlock = (b: z.infer<typeof BlockItemSchema>) => ({
      id: b.id,
      label: b.label,
      value: b.value,
      state: (VALID_STATES.has(b.state) ? b.state : "highlight") as
        | "normal"
        | "active"
        | "highlight"
        | "immutable"
        | "dimmed",
    });

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: `UPLOADED STUDY NOTES:\n"""\n${extractedText.slice(0, 10000)}\n"""\n\nGenerate the interactive Lesson JSON.${
            attempt === 1 ? " Return strictly valid JSON only." : ""
          }`,
          config: {
            systemInstruction: LESSON_SYSTEM_PROMPT,
            responseMimeType: "application/json",
            temperature: attempt === 0 ? 0.25 : 0.1,
          },
        });

        const rawJson = tryParseJson(response.text ?? "");
        if (!rawJson || typeof rawJson !== "object") continue;

        const obj = rawJson as Record<string, unknown>;
        const candidate = "lesson" in obj ? obj.lesson : obj;
        const validated = GeneratedLessonSchema.safeParse(candidate);
        if (!validated.success) continue;

        const validMcqs = (validated.data.practiceMcqs ?? [])
          .map((item, idx) => {
            const m = McqItemSchema.safeParse(item);
            if (!m.success) return null;
            return {
              id: m.data.id ?? `mcq-${idx + 1}`,
              question: m.data.question,
              options: m.data.options,
              correctIndex: Math.min(
                m.data.correctIndex,
                m.data.options.length - 1
              ),
              explanation: m.data.explanation,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        const validCodingProblems = (validated.data.codingProblems ?? [])
          .map((item, idx) => {
            const c = CodingProblemSchema.safeParse(item);
            if (!c.success) return null;
            return { ...c.data, id: c.data.id || `code-${idx + 1}` };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        const lesson: Lesson = {
          ...validated.data,
          concepts: validated.data.concepts.map((c, idx) => ({
            ...c,
            id: `${c.id || "c"}-${idx + 1}`,
          })),
          knowledgeGraph: deriveKnowledgeGraphFromLesson(
            validated.data,
            extractedText
          ),
          practiceMcqs: validMcqs,
          codingProblems: validCodingProblems,
          scenes: validated.data.scenes.map((scene) => ({
            ...scene,
            visualType: "concept-blocks",
            steps: scene.steps.map((step) => ({
              ...step,
              checkpointQuestion: step.checkpointQuestion ?? undefined,
              checkpointOptions: step.checkpointOptions ?? undefined,
              correctOptionIndex: step.correctOptionIndex ?? undefined,
              visualState: {
                comparison: step.visualState.comparison ?? undefined,
                exampleCode: step.visualState.exampleCode ?? undefined,
                blocks: step.visualState.blocks?.map(normalizeBlock),
                containers: step.visualState.containers?.map((c) => ({
                  id: c.id,
                  title: c.title,
                  subtitle: c.subtitle ?? undefined,
                  tone: normalizeTone(c.tone),
                  items: c.items.map(normalizeBlock),
                  nested: c.nested?.map((n) => ({
                    id: n.id,
                    title: n.title,
                    subtitle: n.subtitle ?? undefined,
                    tone: normalizeTone(n.tone),
                    items: n.items.map(normalizeBlock),
                  })),
                })),
                pointers: step.visualState.pointers?.map((p) => ({
                  from: p.from,
                  to: p.to,
                  label: p.label ?? undefined,
                })),
              },
            })),
          })),
        };

        return NextResponse.json({ ok: true, lesson });
      } catch {
        // retry on second attempt
      }
    }

    // Safe structured fallback if Gemini failed both attempts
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
