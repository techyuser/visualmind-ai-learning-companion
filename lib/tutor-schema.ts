import { z } from "zod";
import {
  KnowledgeGraphSchema,
  LearnerModelSchema,
} from "./ai/socratic-schema";

export const MessageRoleSchema = z.enum(["learner", "tutor", "system"]);
export type MessageRole = z.infer<typeof MessageRoleSchema>;

export const MessageKindSchema = z.enum([
  "hint",
  "clarification",
  "redirect",
  "solution",
  "feedback",
]);
export type MessageKind = z.infer<typeof MessageKindSchema>;

export const ArrayStepSchema = z.object({
  stepNumber: z.number().int(),
  label: z.string().max(160),
  array: z.array(z.number()),
  low: z.number().int().nullable().optional(),
  high: z.number().int().nullable().optional(),
  mid: z.number().int().nullable().optional(),
  activeIndices: z.array(z.number().int()).optional(),
  swappedIndices: z.array(z.number().int()).optional(),
  sortedIndices: z.array(z.number().int()).optional(),
  foundIndex: z.number().int().nullable().optional(),
  eliminatedIndices: z.array(z.number().int()).optional(),
});
export type ArrayStep = z.infer<typeof ArrayStepSchema>;

export const FlowchartNodeSchema = z.object({
  id: z.string().max(40),
  label: z.string().max(100),
  kind: z.enum(["start", "process", "decision", "end"]).default("process"),
  active: z.boolean().optional(),
});
export type FlowchartNode = z.infer<typeof FlowchartNodeSchema>;

export const FlowchartEdgeSchema = z.object({
  from: z.string().max(40),
  to: z.string().max(40),
  label: z.string().max(40).optional(),
});
export type FlowchartEdge = z.infer<typeof FlowchartEdgeSchema>;

export const VisualizationPayloadSchema = z.object({
  title: z.string().max(120),
  mode: z.enum(["array_animation", "flowchart", "both"]),
  arraySteps: z.array(ArrayStepSchema).max(16).optional(),
  flowchart: z
    .object({
      nodes: z.array(FlowchartNodeSchema).min(2).max(10),
      edges: z.array(FlowchartEdgeSchema).max(14),
    })
    .optional(),
});
export type VisualizationPayload = z.infer<typeof VisualizationPayloadSchema>;

export const ChatMessageSchema = z.object({
  role: MessageRoleSchema,
  content: z.string().max(4000),
  kind: MessageKindSchema.optional(),
  isFallback: z.boolean().optional(),
  visualization: VisualizationPayloadSchema.nullable().optional(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const UnderstandingLabelSchema = z.enum([
  "Demonstrated Understanding",
  "Developing",
  "Getting Started",
]);
export type UnderstandingLabel = z.infer<typeof UnderstandingLabelSchema>;

export const GapCodeSchema = z.enum([
  "MIDPOINT",
  "BOUNDARY_UPDATE",
  "COMPARISON_DIRECTION",
  "SORTED_INPUT",
  "TRACE_INCOMPLETE",
  "FINAL_INDEX",
  "COUNT",
  "TERMINATION",
  "NONE",
  "OTHER",
]);
export type GapCode = z.infer<typeof GapCodeSchema>;

export const RunStatusSchema = z.enum(["active", "completed"]);
export type RunStatus = z.infer<typeof RunStatusSchema>;

export const CustomProblemSchema = z.object({
  title: z.string().max(140),
  objective: z.string().max(600),
  notes: z.array(z.string().max(800)).max(16),
  array: z.array(z.number()).max(15).optional(),
  target: z.number().optional(),
  requiredElements: z.array(z.string().max(200)).max(8),
  referenceSolutionText: z.string().max(2000),
  solutionVisualization: VisualizationPayloadSchema.optional(),
});
export type CustomProblem = z.infer<typeof CustomProblemSchema>;

export const StudyConceptSchema = z.object({
  id: z.string().max(40),
  title: z.string().max(120),
  summary: z.string().max(400),
  keyPoints: z.array(z.string().max(250)).max(6),
  visualization: VisualizationPayloadSchema,
});
export type StudyConcept = z.infer<typeof StudyConceptSchema>;

export const StudyPackSchema = z.object({
  topicTitle: z.string().max(140),
  concepts: z.array(StudyConceptSchema).min(1).max(5),
  practiceQuestion: CustomProblemSchema,
});
export type StudyPack = z.infer<typeof StudyPackSchema>;

export const RunStateSchema = z.object({
  runId: z.string().min(1).max(100),
  turnCount: z.number().int().min(0).max(3),
  hintCount: z.number().int().min(0).max(2),
  clarificationUsed: z.boolean(),
  status: RunStatusSchema,
  messages: z.array(ChatMessageSchema).max(20),
  lastGap: GapCodeSchema.nullable().optional(),
  label: UnderstandingLabelSchema.nullable().optional(),
  summary: z.string().max(2000).nullable().optional(),
  nextStep: z.string().max(1000).nullable().optional(),
  evidence: z.array(z.string().max(500)).max(10).optional(),
  traceValidated: z.boolean().optional(),
  isFallbackUsed: z.boolean().optional(),
  customProblem: CustomProblemSchema.nullable().optional(),
  knowledgeGraph: KnowledgeGraphSchema.nullable().optional(),
  learnerModel: LearnerModelSchema.nullable().optional(),
});
export type RunState = z.infer<typeof RunStateSchema>;

export const TutorRequestSchema = z.object({
  run: RunStateSchema,
  message: z.string().max(2000),
  action: z.enum(["submit", "show_solution"]),
});
export type TutorRequest = z.infer<typeof TutorRequestSchema>;

export const GeminiClassificationSchema = z.enum([
  "correct",
  "partially_correct",
  "incorrect",
  "off_topic",
  "empty",
  "unsupported",
  "injection",
]);
export type GeminiClassification = z.infer<typeof GeminiClassificationSchema>;

export const GeminiResponseTypeSchema = z.enum([
  "hint1",
  "hint2",
  "clarification",
  "redirect",
  "summary",
]);
export type GeminiResponseType = z.infer<typeof GeminiResponseTypeSchema>;

export const GeminiAssessmentSchema = z.object({
  classification: GeminiClassificationSchema,
  isCorrect: z.boolean(),
  essentialInfoMissing: z.boolean(),
  gap: GapCodeSchema,
  evidence: z.array(z.string().max(400)).min(1).max(5),
  responseType: GeminiResponseTypeSchema,
  tutorMessage: z.string().min(1).max(2000),
  summary: z.string().max(1500).nullable(),
  nextStep: z.string().max(800).nullable(),
  visualization: VisualizationPayloadSchema.nullable().optional(),
});
export type GeminiAssessment = z.infer<typeof GeminiAssessmentSchema>;
