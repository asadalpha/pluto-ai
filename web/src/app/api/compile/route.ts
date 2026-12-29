import { NextResponse } from "next/server";
import {
  compileContextBundle,
  computeSyncDigest,
  type ContextTargetId,
} from "@pluto/context/core";
import { getAllSkillDocuments } from "@/lib/skills";
import { DEFAULT_GITHUB_REPO } from "@/lib/types";

const MAX_MARKDOWN_LEN = 250_000;
const VALID_TARGETS = new Set<ContextTargetId>([
  "agents",
  "claude",
  "cursor",
  "copilot",
  "gemini",
]);

interface CompileRequestBody {
  projectName?: string;
  instructionsMarkdown?: string;
  skills?: string[];
  repoSlug?: string;
  targets?: string[];
}

export async function GET() {
  return NextResponse.json(
    {
      name: "pluto-context-compiler",
      version: "3.0.0",
      targets: Array.from(VALID_TARGETS),
      limits: {
        maxInstructionsLength: MAX_MARKDOWN_LEN,
        maxSkills: 40,
      },
    },
    { status: 200 }
  );
}

export async function POST(request: Request) {
  let body: CompileRequestBody;
  try {
    body = (await request.json()) as CompileRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const markdown =
    typeof body.instructionsMarkdown === "string"
      ? body.instructionsMarkdown
      : "";
  if (markdown.length > MAX_MARKDOWN_LEN) {
    return NextResponse.json(
      { error: `Instructions exceed ${MAX_MARKDOWN_LEN} characters.` },
      { status: 400 }
    );
  }

  const allDocs = getAllSkillDocuments();
  const requestedSlugs = Array.isArray(body.skills)
    ? body.skills.filter((s): s is string => typeof s === "string").slice(0, 40)
    : ["nextjs", "typescript", "monochrome-editorial"];

  const selectedSkills = requestedSlugs
    .map((slug) => allDocs.find((doc) => doc.slug === slug.trim()))
    .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
    .map((doc) => ({
      slug: doc.slug,
      category: doc.category,
      title: doc.title,
      description: doc.description,
      digest: computeSyncDigest(doc.rawContent),
    }));

  const targets = Array.isArray(body.targets)
    ? body.targets.filter((t): t is ContextTargetId =>
        VALID_TARGETS.has(t as ContextTargetId)
      )
    : undefined;

  const report = compileContextBundle({
    projectName:
      typeof body.projectName === "string" && body.projectName.trim()
        ? body.projectName.trim().slice(0, 80)
        : "Pluto App",
    instructionsMarkdown: markdown,
    selectedSkills,
    repoSlug:
      typeof body.repoSlug === "string" && body.repoSlug.trim()
        ? body.repoSlug.trim().slice(0, 120)
        : DEFAULT_GITHUB_REPO,
    targets: targets && targets.length > 0 ? targets : undefined,
  });

  return NextResponse.json(report, { status: 200 });
}
