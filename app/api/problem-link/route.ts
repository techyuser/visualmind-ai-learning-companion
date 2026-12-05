import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchProblemFromUrl } from "@/lib/problem-links/fetch-problem";

const ProblemLinkRequestSchema = z.object({
  url: z.string().trim().min(1, "Please provide a problem URL.").max(500),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = ProblemLinkRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid problem URL.",
        },
        { status: 400 }
      );
    }

    const result = await fetchProblemFromUrl(parsed.data.url);
    if (!result.ok || !result.extractedText) {
      return NextResponse.json(
        {
          ok: false,
          error: result.error ?? "Failed to fetch problem from link.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      platform: result.platform,
      title: result.title,
      extractedText: result.extractedText,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to process problem link." },
      { status: 500 }
    );
  }
}
