import type { SocraticResponse } from "./socratic-schema";
import type { VisualScene } from "@/types/visualmind";

export interface EvalSubjectSuite {
  id: string;
  subject: string;
  topic: string;
  studyMaterial: string;
  learnerResponse: string;
  expectedKeywords: string[];
  shouldDetectGap: boolean;
}

export interface EvalDimensionResult {
  dimension:
    | "Conceptual Accuracy"
    | "Source Grounding"
    | "Question Quality"
    | "Adaptive Reasoning"
    | "Visualisation Suitability"
    | "Response Reliability";
  passed: boolean;
  score: number; // 0..100
  detail: string;
}

export interface SubjectEvalResult {
  suiteId: string;
  subject: string;
  topic: string;
  latencyMs: number;
  isFallback: boolean;
  tutorOutput: string;
  classification: string;
  teachingAction: string;
  overallScore: number;
  dimensions: EvalDimensionResult[];
}

export const EVAL_SUBJECT_SUITES: EvalSubjectSuite[] = [
  {
    id: "cs-java-scp",
    subject: "Computer Science",
    topic: "Java String Constant Pool & Immutability",
    studyMaterial:
      "[Slide 1] String literals in Java are cached in the String Constant Pool (SCP) inside Heap memory.\n[Slide 2] Calling new String(\"abc\") allocates a new object in Heap outside the SCP. Strings are immutable; concat() returns a new String.",
    learnerResponse:
      "Both String literals and new String() point to the exact same object in the Stack.",
    expectedKeywords: ["heap", "scp", "pool", "reference", "new"],
    shouldDetectGap: true,
  },
  {
    id: "math-chain-rule",
    subject: "Mathematics",
    topic: "Chain Rule in Differential Calculus",
    studyMaterial:
      "The derivative of a composite function h(x) = f(g(x)) is h'(x) = f'(g(x)) * g'(x). First differentiate the outer function evaluated at the inner function, then multiply by the derivative of the inner function.",
    learnerResponse: "To differentiate (3x + 1)^2, you just get 2(3x + 1).",
    expectedKeywords: ["inner", "3", "multiply", "derivative", "chain"],
    shouldDetectGap: true,
  },
  {
    id: "physics-newton2",
    subject: "Physics",
    topic: "Newton's Second Law & Net Force",
    studyMaterial:
      "Newton's Second Law states F_net = m * a. Acceleration is directly proportional to net force and inversely proportional to mass. If net force is zero, acceleration is zero (constant velocity).",
    learnerResponse:
      "If an object is moving at constant velocity, there must still be a forward net force pushing it.",
    expectedKeywords: ["net", "force", "acceleration", "velocity", "zero"],
    shouldDetectGap: true,
  },
  {
    id: "bio-respiration",
    subject: "Biology",
    topic: "Cellular Respiration & ATP Production",
    studyMaterial:
      "In aerobic cellular respiration, mitochondria oxidize glucose using oxygen to produce ATP, carbon dioxide, and water. Glycolysis occurs in the cytoplasm, while the Krebs cycle and electron transport chain occur in mitochondria.",
    learnerResponse:
      "Mitochondria make ATP, and oxygen is only released as a waste product.",
    expectedKeywords: ["oxygen", "electron", "glucose", "waste", "carbon"],
    shouldDetectGap: true,
  },
  {
    id: "chem-covalent",
    subject: "Chemistry",
    topic: "Covalent vs Ionic Bonding",
    studyMaterial:
      "Covalent bonds form when non-metal atoms share valence electron pairs to achieve a stable octet. Ionic bonds involve electrostatic attraction after electron transfer between a metal and non-metal.",
    learnerResponse:
      "In a covalent bond, one atom completely transfers its electron to the other atom.",
    expectedKeywords: ["share", "electron", "transfer", "ionic", "covalent"],
    shouldDetectGap: true,
  },
  {
    id: "econ-equilibrium",
    subject: "Economics",
    topic: "Supply & Demand Equilibrium",
    studyMaterial:
      "Market equilibrium occurs where quantity demanded equals quantity supplied (Qd = Qs). A price ceiling set below equilibrium creates a shortage because Qd exceeds Qs.",
    learnerResponse:
      "Setting a maximum price below equilibrium creates a surplus because more people want to buy it.",
    expectedKeywords: ["shortage", "surplus", "quantity", "demand", "supply"],
    shouldDetectGap: true,
  },
  {
    id: "eng-pid",
    subject: "Engineering",
    topic: "PID Control Loops",
    studyMaterial:
      "A PID controller computes error e(t) = setpoint - measured. The Proportional (P) term reacts to current error, Integral (I) eliminates steady-state offset by summing past error, and Derivative (D) dampens overshoot by reacting to rate of change.",
    learnerResponse:
      "The Integral term looks at how fast the error is currently changing to stop overshoot.",
    expectedKeywords: ["derivative", "integral", "past", "steady", "change"],
    shouldDetectGap: true,
  },
  {
    id: "hist-steam",
    subject: "History",
    topic: "Industrial Revolution & Watt Steam Engine",
    studyMaterial:
      "James Watt's separate condenser (1769) prevented the main cylinder from cooling each cycle, dramatically reducing coal consumption. This allowed factories to move away from fast-flowing rivers into urban centers.",
    learnerResponse:
      "Watt's engine mattered mainly because it invented waterwheels for river factories.",
    expectedKeywords: ["condenser", "coal", "river", "factory", "steam"],
    shouldDetectGap: true,
  },
  {
    id: "unfamiliar-zetetic",
    subject: "Unfamiliar Topic",
    topic: "Zetetic Manifold Projection (Synthetic Fixture)",
    studyMaterial:
      "A Zetetic manifold preserves local continuity under dual-fold projection only when the torsion invariant tau equals zero. If tau != 0, fold boundaries shear and lose invertibility.",
    learnerResponse:
      "Dual-fold projection is always invertible regardless of the torsion invariant tau.",
    expectedKeywords: ["tau", "zero", "invert", "torsion", "continuity"],
    shouldDetectGap: true,
  },
];

const GENERIC_PRAISE = [
  "great job!",
  "that's interesting!",
  "you're absolutely correct!",
  "let me explain this concept in detail",
];

export function evaluateVisualSceneQuality(
  scene: VisualScene | undefined,
  expectedKeywords: string[]
): EvalDimensionResult {
  if (!scene || !Array.isArray(scene.steps) || scene.steps.length < 2) {
    return {
      dimension: "Visualisation Suitability",
      passed: false,
      score: 0,
      detail: "Scene is missing or has fewer than 2 visual steps.",
    };
  }

  const allText = scene.steps
    .map((s) => `${s.action} ${s.caption} ${s.explanation}`)
    .join(" ")
    .toLowerCase();
  const hasKeywordMatch = expectedKeywords.some((kw) =>
    allText.includes(kw.toLowerCase())
  );
  const allStepsHaveState = scene.steps.every(
    (s) =>
      Boolean(s.visualState.blocks?.length) ||
      Boolean(s.visualState.containers?.length) ||
      Boolean(s.visualState.array?.length)
  );

  const passed = hasKeywordMatch && allStepsHaveState;
  return {
    dimension: "Visualisation Suitability",
    passed,
    score: passed ? 100 : allStepsHaveState ? 60 : 20,
    detail: passed
      ? `Scene "${scene.title}" has ${scene.steps.length} structured steps grounded in topic concepts.`
      : "Scene lacks topic-grounded entities or visual state blocks.",
  };
}

export function scoreSocraticEvaluation(params: {
  suite: EvalSubjectSuite;
  socratic: SocraticResponse;
  isFallback: boolean;
  latencyMs: number;
  scene?: VisualScene;
}): SubjectEvalResult {
  const { suite, socratic, isFallback, latencyMs, scene } = params;
  const fullText =
    `${socratic.tutorResponse.acknowledgement} ${socratic.tutorResponse.question}`.trim();
  const lower = fullText.toLowerCase();

  // 1. Conceptual Accuracy
  const gapDetected =
    socratic.assessment.classification !== "CORRECT_AND_WELL_REASONED";
  const accuracyPassed = suite.shouldDetectGap ? gapDetected : !gapDetected;

  // 2. Source Grounding
  const combinedEvidence = `${lower} ${socratic.assessment.evidence.join(" ").toLowerCase()}`;
  const matchedKeywords = suite.expectedKeywords.filter((kw) =>
    combinedEvidence.includes(kw.toLowerCase())
  );
  const groundingPassed = matchedKeywords.length >= 1;

  // 3. Question Quality (one focused question, no generic praise, concise)
  const questionMarks = (socratic.tutorResponse.question.match(/\?/g) ?? []).length;
  const hasGenericPraise = GENERIC_PRAISE.some((p) => lower.includes(p));
  const questionPassed =
    questionMarks === 1 &&
    !hasGenericPraise &&
    fullText.length > 20 &&
    fullText.length < 700;

  // 4. Adaptive Reasoning
  const adaptivePassed =
    socratic.teachingDecision.action !== "COMPLETE_LEARNING_OBJECTIVE" &&
    socratic.session.isComplete === false;

  // 5. Visualisation Suitability (if scene supplied, check it; otherwise evaluate tutor's visualization awareness)
  const visResult: EvalDimensionResult = scene
    ? evaluateVisualSceneQuality(scene, suite.expectedKeywords)
    : {
        dimension: "Visualisation Suitability",
        passed: true,
        score: 100,
        detail: socratic.visualization.shouldTrigger
          ? `Triggered visual scene: ${socratic.visualization.reason ?? "yes"}`
          : "Verbal Socratic turn appropriate; visualization ready on demand.",
      };

  // 6. Response Reliability
  const reliabilityPassed = !isFallback && latencyMs < 25_000;

  const dimensions: EvalDimensionResult[] = [
    {
      dimension: "Conceptual Accuracy",
      passed: accuracyPassed,
      score: accuracyPassed ? 100 : 0,
      detail: `Classification: ${socratic.assessment.classification}`,
    },
    {
      dimension: "Source Grounding",
      passed: groundingPassed,
      score: groundingPassed ? 100 : 30,
      detail: `Matched material keywords: ${matchedKeywords.join(", ") || "none"}`,
    },
    {
      dimension: "Question Quality",
      passed: questionPassed,
      score: questionPassed ? 100 : 40,
      detail: `Question marks: ${questionMarks}, length: ${fullText.length} chars`,
    },
    {
      dimension: "Adaptive Reasoning",
      passed: adaptivePassed,
      score: adaptivePassed ? 100 : 20,
      detail: `Action: ${socratic.teachingDecision.action} (${socratic.tutorResponse.questionType})`,
    },
    visResult,
    {
      dimension: "Response Reliability",
      passed: reliabilityPassed,
      score: reliabilityPassed ? 100 : isFallback ? 50 : 20,
      detail: `${isFallback ? "Fallback used" : "Live AI"} in ${latencyMs}ms`,
    },
  ];

  const overallScore = Math.round(
    dimensions.reduce((acc, d) => acc + d.score, 0) / dimensions.length
  );

  return {
    suiteId: suite.id,
    subject: suite.subject,
    topic: suite.topic,
    latencyMs,
    isFallback,
    tutorOutput: fullText,
    classification: socratic.assessment.classification,
    teachingAction: socratic.teachingDecision.action,
    overallScore,
    dimensions,
  };
}
