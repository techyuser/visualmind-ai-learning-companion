import { NextResponse } from "next/server";
import { z } from "zod";
import {
  EVAL_SUBJECT_SUITES,
  scoreSocraticEvaluation,
} from "@/lib/ai/eval-benchmark";
import { buildFallbackKnowledgeGraph } from "@/lib/ai/knowledge-analyzer";
import { runSocraticEngine } from "@/lib/ai/socratic-engine";
import { createInitialRunState } from "@/lib/run-state";

const EvalLabRequestSchema = z.object({
  suiteId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = EvalLabRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Invalid evaluation request." },
        { status: 400 }
      );
    }

    const suites = parsed.data.suiteId
      ? EVAL_SUBJECT_SUITES.filter((s) => s.id === parsed.data.suiteId)
      : EVAL_SUBJECT_SUITES;

    if (suites.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Unknown evaluation suite ID." },
        { status: 404 }
      );
    }

    const results = await Promise.all(
      suites.map(async (suite) => {
        const start = Date.now();
        const run = createInitialRunState(`eval_${suite.id}`);
        run.customProblem = {
          title: suite.topic,
          objective: `Understand ${suite.topic}`,
          notes: suite.studyMaterial.split("\n"),
          requiredElements: suite.expectedKeywords.slice(0, 3),
          referenceSolutionText: suite.studyMaterial,
        };
        const knowledgeGraph = buildFallbackKnowledgeGraph(
          suite.studyMaterial,
          suite.topic
        );

        const { socratic, isFallback } = await runSocraticEngine({
          run,
          learnerMessage: suite.learnerResponse,
          knowledgeGraph,
        });

        const latencyMs = Date.now() - start;
        return scoreSocraticEvaluation({
          suite,
          socratic,
          isFallback,
          latencyMs,
        });
      })
    );

    const averageScore = Math.round(
      results.reduce((acc, r) => acc + r.overallScore, 0) / results.length
    );

    return NextResponse.json({
      ok: true,
      averageScore,
      totalSuites: results.length,
      results,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Evaluation benchmark failed." },
      { status: 500 }
    );
  }
}
