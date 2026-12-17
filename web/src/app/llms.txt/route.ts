import { getAllEcosystemSkills } from "@/data/ecosystem";
import { getAllSkillSummaries } from "@/lib/skills";
import {
  CATEGORY_CONFIGS,
  DEFAULT_GITHUB_REPO,
  ECOSYSTEM_CATEGORY_CONFIGS,
  formatExternalInstallCmd,
} from "@/lib/types";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const skills = getAllSkillSummaries();
  const ecosystem = getAllEcosystemSkills();

  const lines: string[] = [
    "# Pluto — Minimal Agent Skills Hub",
    "",
    "> Open, modular SKILL.md capabilities across languages, frontend, backend, mobile, infrastructure, and systems.",
    "",
    "## Quick Connect",
    `- Install via CLI: npx skills add ${DEFAULT_GITHUB_REPO}`,
    `- Install specific skill: npx skills add ${DEFAULT_GITHUB_REPO} --skill <slug>`,
    `- MCP HTTP endpoint: ${origin}/api/mcp`,
    "",
    "## Pluto Core Skills (MIT)",
    "",
  ];

  for (const cat of CATEGORY_CONFIGS) {
    const catSkills = skills.filter((s) => s.category === cat.id);
    if (catSkills.length === 0) continue;
    lines.push(`### ${cat.label}`);
    for (const s of catSkills) {
      lines.push(
        `- [${s.slug}](${origin}${s.rawPath}): ${s.summary} — ${s.description} (Web: ${origin}/skills/${s.slug})`
      );
    }
    lines.push("");
  }

  lines.push("## Upstream Ecosystem & Creative Packs", "");

  for (const cat of ECOSYSTEM_CATEGORY_CONFIGS) {
    const items = ecosystem.filter((e) => e.category === cat.id);
    if (items.length === 0) continue;
    lines.push(`### ${cat.label}`);
    for (const item of items) {
      const cmd = formatExternalInstallCmd(item.repo, item.skillFlag);
      lines.push(
        `- [${item.name}](${item.githubUrl}) (${item.license}): ${item.summary} — Install: \`${cmd}\``
      );
    }
    lines.push("");
  }

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
