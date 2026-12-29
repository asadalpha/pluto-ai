export type SkillCategory =
  | "languages"
  | "frontend"
  | "backend"
  | "mobile"
  | "infra"
  | "systems";

export type EcosystemCategory =
  | "anthropic"
  | "vercel"
  | "ai-video"
  | "ugc"
  | "image-gen"
  | "misc";

export interface CategoryConfig {
  id: SkillCategory;
  label: string;
  shortLabel: string;
}

export interface EcosystemCategoryConfig {
  id: EcosystemCategory;
  label: string;
  shortLabel: string;
}

export const ECOSYSTEM_CATEGORY_CONFIGS: readonly EcosystemCategoryConfig[] = [
  { id: "anthropic", label: "CLAUDE / ANTHROPIC", shortLabel: "Claude" },
  { id: "vercel", label: "VERCEL", shortLabel: "Vercel" },
  { id: "ai-video", label: "AI VIDEO", shortLabel: "AI Video" },
  { id: "ugc", label: "UGC & ADS", shortLabel: "UGC" },
  { id: "image-gen", label: "IMAGE GEN", shortLabel: "Image Gen" },
  { id: "misc", label: "MISC GITHUB", shortLabel: "Misc" },
] as const;

export interface EcosystemSkill {
  id: string;
  name: string;
  repo: string;
  skillFlag: string | null;
  category: EcosystemCategory;
  license: string;
  summary: string;
  githubUrl: string;
  tags: string[];
}

export function getEcosystemCategoryLabel(category: EcosystemCategory): string {
  return (
    ECOSYSTEM_CATEGORY_CONFIGS.find((c) => c.id === category)?.label ??
    category.toUpperCase()
  );
}

export function formatExternalInstallCmd(
  repo: string,
  skillFlag: string | null
): string {
  return skillFlag
    ? `npx skills add ${repo} --skill ${skillFlag}`
    : `npx skills add ${repo}`;
}

export const CATEGORY_CONFIGS: readonly CategoryConfig[] = [
  { id: "languages", label: "LANGUAGES", shortLabel: "Languages" },
  { id: "frontend", label: "FRONTEND", shortLabel: "Frontend" },
  { id: "backend", label: "BACKEND", shortLabel: "Backend" },
  { id: "mobile", label: "MOBILE", shortLabel: "Mobile" },
  { id: "infra", label: "INFRASTRUCTURE", shortLabel: "Infra" },
  { id: "systems", label: "SYSTEMS & CLI", shortLabel: "Systems" },
] as const;

export const DEFAULT_GITHUB_REPO =
  process.env.NEXT_PUBLIC_PLUTO_REPO ?? "asadalpha/pluto-ai";

export const DEFAULT_MCP_URL =
  process.env.NEXT_PUBLIC_PLUTO_MCP_URL ?? "https://mcp.plutoapp.workers.dev/mcp";

export interface SkillMetadata {
  author?: string;
  version?: string;
  category?: string;
  [key: string]: string | undefined;
}

export interface SkillSummary {
  slug: string;
  title: string;
  category: SkillCategory;
  summary: string;
  description: string;
  license: string;
  metadata: SkillMetadata;
  rawPath: string;
  lineCount: number;
}

export interface SkillDocument extends SkillSummary {
  body: string;
  rawContent: string;
}

export function getCategoryLabel(category: SkillCategory): string {
  return (
    CATEGORY_CONFIGS.find((c) => c.id === category)?.label ??
    category.toUpperCase()
  );
}

export function buildAgentsMd(
  skills: readonly Pick<
    SkillSummary,
    "slug" | "title" | "category" | "summary" | "description"
  >[],
  repo: string = DEFAULT_GITHUB_REPO,
  origin?: string
): string {
  const cleanRepo = repo.trim() || DEFAULT_GITHUB_REPO;
  const cleanOrigin = origin?.replace(/\/$/, "");
  const skillNames = skills.map((s) => s.slug);

  const installBlock =
    skillNames.length > 0
      ? `\`\`\`bash\nnpx skills add ${cleanRepo} --skill ${skillNames.join(" ")}\n\`\`\``
      : `\`\`\`bash\nnpx skills add ${cleanRepo}\n\`\`\``;

  const skillEntries =
    skills.length > 0
      ? skills
          .map((s) => {
            const rawLine = cleanOrigin
              ? `\n  - Raw: ${cleanOrigin}/raw/${s.category}/${s.slug}/SKILL.md`
              : "";
            return `- **${s.slug}** (\`${s.category}\`): ${s.description}\n  - Installed Path: \`.agents/skills/${s.slug}/SKILL.md\`\n  - Repo Source: \`skills/${s.category}/${s.slug}/SKILL.md\`${rawLine}`;
          })
          .join("\n")
      : "- No specific skills selected yet. Install skills into `.agents/skills/` and list their triggers here.";

  return `# AGENTS.md

Universal project instructions for coding agents (Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, Antigravity).

## Baseline Invariants

- Read relevant skill files under \`.agents/skills/<skill>/SKILL.md\` before editing code in that domain.
- Keep diffs scoped, preserve existing comments/docs, and verify every change with the project's lint, typecheck, and build commands.
- Do not fabricate command output, test results, or file paths.

## Active Skills (${skills.length})

${skillEntries}

## Install Skills

${installBlock}
`;
}

export function buildClaudeMdPointer(): string {
  return "@AGENTS.md\n";
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard) return false;
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false
  );
}
