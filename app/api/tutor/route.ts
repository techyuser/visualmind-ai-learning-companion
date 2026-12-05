import { NextResponse } from "next/server";
import { runSocraticEngine } from "@/lib/ai/socratic-engine";
import { evaluateWithGemini } from "@/lib/gemini";
import {
  applyAssessmentTransition,
  applyPrecheckRedirect,
  applyShowSolution,
  shouldUsePrecheck,
} from "@/lib/run-state";
import { TutorRequestSchema } from "@/lib/tutor-schema";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = TutorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Malformed request payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { run, message, action } = parsed.data;

    if (run.status === "completed" || run.turnCount >= 3) {
      return NextResponse.json(
        {
          ok: false,
          error: "This run is already completed. Start a new run to continue.",
        },
        { status: 409 }
      );
    }

    if (action === "show_solution") {
      const result = applyShowSolution(run, message);
      return NextResponse.json({
        ok: true,
        run: result.nextRun,
        assistantMessage: result.assistantMessage,
      });
    }

    const precheck = shouldUsePrecheck(message);
    if (precheck.type === "show_solution") {
      const result = applyShowSolution(run, message);
      return NextResponse.json({
        ok: true,
        run: result.nextRun,
        assistantMessage: result.assistantMessage,
      });
    }

    if (precheck.type === "empty" || precheck.type === "injection") {
      const result = applyPrecheckRedirect(run, message, precheck.type);
      return NextResponse.json({
        ok: true,
        run: result.nextRun,
        assistantMessage: result.assistantMessage,
      });
    }

    // Use the Universal Socratic Reasoning Engine for uploaded material / general topics
    if (run.customProblem || run.knowledgeGraph) {
      const { socratic, updatedLearnerModel, assessment, isFallback } =
        await runSocraticEngine({
          run,
          learnerMessage: message,
          knowledgeGraph: run.knowledgeGraph,
          learnerModel: run.learnerModel,
        });

      const result = applyAssessmentTransition(
        { ...run, learnerModel: updatedLearnerModel },
        message,
        assessment,
        isFallback
      );

      return NextResponse.json({
        ok: true,
        run: result.nextRun,
        assistantMessage: result.assistantMessage,
        socraticMeta: {
          action: socratic.teachingDecision.action,
          questionType: socratic.tutorResponse.questionType,
          shouldTriggerVisualization: socratic.visualization.shouldTrigger,
          visualizationReason: socratic.visualization.reason,
        },
      });
    }

    // Official Binary Search Concept Card mode
    const { assessment, isFallback } = await evaluateWithGemini(run, message);
    const result = applyAssessmentTransition(run, message, assessment, isFallback);

    return NextResponse.json({
      ok: true,
      run: result.nextRun,
      assistantMessage: result.assistantMessage,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Internal server error while processing turn." },
      { status: 500 }
    );
  }
}
