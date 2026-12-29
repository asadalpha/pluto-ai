import { NextResponse } from "next/server";
import { analyzeDiffIntegrity } from "@pluto/evals/core";
import { getEvalsIndex } from "@/lib/evals";

const MAX_DIFF_CHARS = 300_000;

export async function GET() {
  const index = getEvalsIndex();
  return NextResponse.json(
    {
      generatedAt: index.generatedAt,
      suiteCount: index.suiteCount,
      totalTasks: index.totalTasks,
      avgBaselinePassRate: index.avgBaselinePassRate,
      avgSkillPassRate: index.avgSkillPassRate,
      avgLiftPercentagePoints: index.avgLiftPercentagePoints,
      suites: index.suites.map((suite) => ({
        slug: suite.slug,
        category: suite.category,
        title: suite.title,
        taskCount: suite.taskCount,
        baselinePassRate: suite.baselinePassRate,
        skillPassRate: suite.skillPassRate,
        liftPercentagePoints: suite.liftPercentagePoints,
      })),
    },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  let body: { diff?: unknown };
  try {
    body = (await request.json()) as { diff?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (typeof body.diff !== "string" || body.diff.trim().length === 0) {
    return NextResponse.json(
      { error: "A non-empty unified git diff string is required." },
      { status: 400 }
    );
  }

  if (body.diff.length > MAX_DIFF_CHARS) {
    return NextResponse.json(
      { error: `Diff payload exceeds ${MAX_DIFF_CHARS} characters.` },
      { status: 400 }
    );
  }

  const report = analyzeDiffIntegrity(body.diff);
  return NextResponse.json(report, { status: 200 });
}
