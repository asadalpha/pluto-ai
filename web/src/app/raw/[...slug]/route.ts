import {
  getAllSkillSummaries,
  getSkillByCategoryAndSlug,
  getSkillBySlug,
} from "@/lib/skills";

export function generateStaticParams() {
  return getAllSkillSummaries().map((s) => ({
    slug: [s.category, s.slug, "SKILL.md"],
  }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug: segments } = await context.params;

  let skill;
  if (segments.length === 3 && segments[2] === "SKILL.md") {
    skill = getSkillByCategoryAndSlug(segments[0], segments[1]);
  } else if (segments.length === 2 && segments[1] === "SKILL.md") {
    skill = getSkillBySlug(segments[0]);
  } else if (segments.length === 2) {
    skill = getSkillByCategoryAndSlug(segments[0], segments[1]);
  } else if (segments.length === 1) {
    skill = getSkillBySlug(segments[0]);
  }

  if (!skill) {
    return new Response("Skill not found.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(skill.rawContent, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
    },
  });
}
