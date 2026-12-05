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

function isAuthorizedDeveloper(request: Request): {
  allowed: boolean;
  status: number;
  error?: string;
} {
  const configuredToken = process.env.EVAL_LAB_TOKEN?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && !configuredToken) {
    return {
      allowed: false,
      status: 403,
      error: "Evaluation Lab is disabled in production without EVAL_LAB_TOKEN.",
    };
  }

  if (configuredToken) {
    const headerToken =
      request.headers.get("x-eval-token")?.trim() ??
      request.headers
        .get("authorization")
        ?.replace(/^Bearer\s+/i, "")
        .trim();

    if (!headerToken || headerToken !== configuredToken) {
      return {
        allowed: false,
        status: 401,
        error: "Unauthorized: valid developer token required.",
      };
    }
  }

  return { allowed: true, status: 200 };
}

export async function POST(request: Request) {
  try {
    const auth = isAuthorizedDeveloper(request);
    if (!auth.allowed) {
      return NextResponse.json(
        { ok: false, error: auth.error },
        { status: auth.status }
      );
    }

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
