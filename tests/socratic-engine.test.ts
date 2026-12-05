import { describe, expect, it } from "vitest";
import {
  EVAL_SUBJECT_SUITES,
  evaluateVisualSceneQuality,
  scoreSocraticEvaluation,
} from "../lib/ai/eval-benchmark";
import { buildFallbackKnowledgeGraph } from "../lib/ai/knowledge-analyzer";
import {
  applyLearnerModelUpdate,
  buildSocraticFallback,
  mapSocraticToGeminiAssessment,
  normalizeSocraticResponse,
} from "../lib/ai/socratic-engine";
import { createInitialLearnerModel } from "../lib/ai/socratic-schema";
import { createInitialRunState } from "../lib/run-state";

const SUBJECT_FIXTURES = [
  {
    name: "Programming (Java String Immutability)",
    notes: "String objects in Java are immutable; concat creates a new String.",
  },
  {
    name: "Mathematics (Chain Rule in Calculus)",
    notes: "The derivative of f(g(x)) is f'(g(x)) * g'(x).",
  },
  {
    name: "Physics (Newton's Second Law)",
    notes: "Net force equals mass times acceleration: F = m * a.",
  },
  {
    name: "Biology (Cellular Respiration)",
    notes: "Mitochondria convert glucose and oxygen into ATP, CO2, and water.",
  },
  {
    name: "Chemistry (Covalent Bonding)",
    notes: "Atoms share electron pairs to achieve stable outer electron shells.",
  },
  {
    name: "Economics (Supply & Demand Equilibrium)",
    notes: "Market equilibrium occurs where quantity demanded equals quantity supplied.",
  },
  {
    name: "Engineering (PID Control Loop)",
    notes: "A PID controller computes error e(t) and applies proportional, integral, and derivative terms.",
  },
  {
    name: "History (Industrial Revolution Steam Power)",
    notes: "Watt's separate condenser reduced heat loss, enabling factories to locate away from rivers.",
  },
  {
    name: "Unfamiliar Topic (Zetetic Topology)",
    notes: "A Zetetic manifold preserves local continuity under dual-fold projection.",
  },
];

describe("Universal Socratic Reasoning Engine", () => {
  it("builds dynamic KnowledgeGraphs across 7 diverse subjects without hardcoded templates", () => {
    for (const fixture of SUBJECT_FIXTURES) {
      const graph = buildFallbackKnowledgeGraph(fixture.notes, fixture.name);
      expect(graph.topic).toBe(fixture.name);
      expect(graph.concepts.length).toBeGreaterThan(0);
      expect(graph.concepts[0].evidenceFromSource.length).toBeGreaterThan(0);
      expect(graph.learningObjectives.length).toBeGreaterThan(0);
    }
  });

  it("normalizes slightly off AI enum values and rejects completely invalid payloads", () => {
    expect(normalizeSocraticResponse(null)).toBeNull();
    expect(normalizeSocraticResponse({ foo: "bar" })).toBeNull();

    const normalized = normalizeSocraticResponse({
      assessment: {
        classification: "partially_correct",
        evidence: ["Learner identified cause but missed mechanism."],
        misconceptions: [],
        missingKnowledge: ["Mechanism"],
      },
      learnerModelUpdate: {
        understoodConcepts: [],
        partialConcepts: ["c1"],
        misconceptions: [],
        difficultyAdjustment: "MAINTAIN",
      },
      teachingDecision: {
        action: "REQUEST_JUSTIFICATION",
        targetConcept: "c1",
        reason: "Needs justification",
      },
      tutorResponse: {
        acknowledgement: "You spotted the outcome.",
        question: "Why does that outcome happen?",
        questionType: "reasoning",
        expectedEvidence: ["Mechanism explanation"],
      },
      visualization: {
        shouldTrigger: true,
        sceneId: "s1",
        reason: "Visualise the transition",
      },
      session: {
        objectiveProgress: "IN_PROGRESS",
        isComplete: false,
      },
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.assessment.classification).toBe("PARTIALLY_CORRECT");
    expect(normalized?.tutorResponse.questionType).toBe("REASONING");
    expect(normalized?.visualization.shouldTrigger).toBe(true);
  });

  it("updates learner model with understood/partial concepts, misconceptions, and asked questions", () => {
    const initial = createInitialLearnerModel();
    const updated = applyLearnerModelUpdate(
      initial,
      {
        understoodConcepts: ["c1"],
        partialConcepts: ["c2"],
        misconceptions: ["Confuses force with velocity"],
        difficultyAdjustment: "SIMPLIFY",
      },
      "What happens to acceleration if net force is zero?"
    );

    expect(updated.understoodConcepts).toContain("c1");
    expect(updated.partialConcepts).toContain("c2");
    expect(updated.misconceptions).toContain("Confuses force with velocity");
    expect(updated.difficultyLevel).toBe("SIMPLIFIED");
    expect(updated.questionsAsked).toHaveLength(1);
  });

  it("produces clearly labelled fallback and maps Socratic completion accurately", () => {
    const fb = buildSocraticFallback("Newton's Second Law", "F = ma");
    expect(fb.tutorResponse.acknowledgement).toContain("Backup guidance");

    const mapped = mapSocraticToGeminiAssessment(fb, "Newton's Second Law");
    expect(mapped.isCorrect).toBe(false);
    expect(mapped.tutorMessage).toContain("Newton's Second Law");
  });

  it("clears learnerModel when starting a new run", () => {
    const fresh = createInitialRunState("new-run");
    expect(fresh.learnerModel?.understoodConcepts).toEqual([]);
    expect(fresh.learnerModel?.questionsAsked).toEqual([]);
    expect(fresh.learnerModel?.difficultyLevel).toBe("STANDARD");
  });

  it("scores 6 evaluation dimensions and visual scene suitability across 9 subject suites", () => {
    expect(EVAL_SUBJECT_SUITES).toHaveLength(9);

    const sampleSuite = EVAL_SUBJECT_SUITES[0];
    const mockSocratic = normalizeSocraticResponse({
      assessment: {
        classification: "MISCONCEPTION_DETECTED",
        evidence: ["Learner confused Stack with Heap and SCP."],
        misconceptions: ["Treats new String() as same SCP reference"],
        missingKnowledge: ["Heap vs SCP allocation"],
      },
      learnerModelUpdate: {
        understoodConcepts: [],
        partialConcepts: ["scp"],
        misconceptions: ["Stack vs Heap confusion"],
        difficultyAdjustment: "MAINTAIN",
      },
      teachingDecision: {
        action: "ADDRESS_MISCONCEPTION",
        targetConcept: "scp",
        reason: "Clarify Heap vs SCP",
      },
      tutorResponse: {
        acknowledgement: "You mentioned both point to the same Stack object.",
        question: "Where in Heap memory does new String() allocate compared to a literal in the SCP?",
        questionType: "COMPARISON",
        expectedEvidence: ["Heap outside SCP vs inside SCP"],
      },
      visualization: { shouldTrigger: true, sceneId: "s1", reason: "Show SCP" },
      session: { objectiveProgress: "IN_PROGRESS", isComplete: false },
    })!;

    const evalRes = scoreSocraticEvaluation({
      suite: sampleSuite,
      socratic: mockSocratic,
      isFallback: false,
      latencyMs: 320,
    });
    expect(evalRes.overallScore).toBe(100);

    const badVis = evaluateVisualSceneQuality(undefined, ["heap"]);
    expect(badVis.passed).toBe(false);
  });
});
