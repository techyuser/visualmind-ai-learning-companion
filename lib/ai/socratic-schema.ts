import { z } from "zod";

export const ConceptNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  keyPrinciples: z.array(z.string()).default([]),
  prerequisites: z.array(z.string()).default([]),
  misconceptions: z.array(z.string()).default([]),
  evidenceFromSource: z.array(z.string()).default([]),
});
export type ConceptNode = z.infer<typeof ConceptNodeSchema>;

export const ConceptRelationshipSchema = z.object({
  from: z.string(),
  to: z.string(),
  relationship: z.string(),
  explanation: z.string(),
});
export type ConceptRelationship = z.infer<typeof ConceptRelationshipSchema>;

export const LearningObjectiveSchema = z.object({
  id: z.string(),
  description: z.string(),
  requiredUnderstanding: z.array(z.string()).default([]),
  assessmentCriteria: z.array(z.string()).default([]),
});
export type LearningObjective = z.infer<typeof LearningObjectiveSchema>;

export const KnowledgeGraphSchema = z.object({
  subject: z.string(),
  topic: z.string(),
  sourceReferences: z
    .array(z.object({ id: z.string(), excerpt: z.string() }))
    .default([]),
  concepts: z.array(ConceptNodeSchema).min(1),
  relationships: z.array(ConceptRelationshipSchema).default([]),
  learningObjectives: z.array(LearningObjectiveSchema).default([]),
});
export type KnowledgeGraph = z.infer<typeof KnowledgeGraphSchema>;

export const LearnerModelSchema = z.object({
  understoodConcepts: z.array(z.string()).default([]),
  partialConcepts: z.array(z.string()).default([]),
  misconceptions: z.array(z.string()).default([]),
  prerequisiteGaps: z.array(z.string()).default([]),
  questionsAsked: z.array(z.string()).default([]),
  difficultyLevel: z.enum(["SIMPLIFIED", "STANDARD", "ADVANCED"]).default("STANDARD"),
  preferredApproach: z.string().optional(),
});
export type LearnerModel = z.infer<typeof LearnerModelSchema>;

export const SocraticClassificationSchema = z.enum([
  "CORRECT_AND_WELL_REASONED",
  "CORRECT_BUT_INCOMPLETE",
  "PARTIALLY_CORRECT",
  "INCORRECT",
  "MISCONCEPTION_DETECTED",
  "MISSING_PREREQUISITE",
  "UNCLEAR_RESPONSE",
  "OFF_TOPIC",
]);
export type SocraticClassification = z.infer<
  typeof SocraticClassificationSchema
>;

export const TeachingActionSchema = z.enum([
  "ADVANCE_CONCEPT",
  "CLARIFY_REASONING",
  "ADDRESS_MISCONCEPTION",
  "REVISIT_PREREQUISITE",
  "REQUEST_JUSTIFICATION",
  "REQUEST_PREDICTION",
  "APPLY_KNOWLEDGE",
  "VISUALISE_CONCEPT",
  "VERIFY_UNDERSTANDING",
  "COMPLETE_LEARNING_OBJECTIVE",
]);
export type TeachingAction = z.infer<typeof TeachingActionSchema>;

export const QuestionTypeSchema = z.enum([
  "DISCOVERY",
  "PREREQUISITE",
  "REASONING",
  "PREDICTION",
  "COMPARISON",
  "APPLICATION",
  "CAUSAL",
  "REFLECTION",
]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const SocraticResponseSchema = z.object({
  assessment: z.object({
    classification: SocraticClassificationSchema,
    evidence: z.array(z.string()).min(1),
    misconceptions: z.array(z.string()).default([]),
    missingKnowledge: z.array(z.string()).default([]),
  }),
  learnerModelUpdate: z.object({
    understoodConcepts: z.array(z.string()).default([]),
    partialConcepts: z.array(z.string()).default([]),
    misconceptions: z.array(z.string()).default([]),
    difficultyAdjustment: z
      .enum(["SIMPLIFY", "MAINTAIN", "INCREASE"])
      .default("MAINTAIN"),
  }),
  teachingDecision: z.object({
    action: TeachingActionSchema,
    targetConcept: z.string(),
    reason: z.string(),
  }),
  tutorResponse: z.object({
    acknowledgement: z.string(),
    question: z.string().min(1),
    questionType: QuestionTypeSchema,
    expectedEvidence: z.array(z.string()).default([]),
  }),
  visualization: z.object({
    shouldTrigger: z.boolean().default(false),
    sceneId: z.string().nullable().default(null),
    reason: z.string().nullable().default(null),
  }),
  session: z.object({
    objectiveProgress: z
      .enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETE"])
      .default("IN_PROGRESS"),
    isComplete: z.boolean().default(false),
  }),
});
export type SocraticResponse = z.infer<typeof SocraticResponseSchema>;

export function createInitialLearnerModel(): LearnerModel {
  return {
    understoodConcepts: [],
    partialConcepts: [],
    misconceptions: [],
    prerequisiteGaps: [],
    questionsAsked: [],
    difficultyLevel: "STANDARD",
  };
}
