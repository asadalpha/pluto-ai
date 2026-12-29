import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  auditFiles,
  auditGitHubRepo,
  auditLiveUrl,
  extractFilesFromUnifiedDiff,
  parseGitHubRepoSlug,
} from "@pluto/audit/core";
import {
  compileContextBundle,
  computeSyncDigest,
  type ContextTargetId,
} from "@pluto/context/core";
import {
  analyzeDiffIntegrity,
  scoreSuiteReplay,
  type EvalSuiteDefinition,
  type SkillEvalBenchmarkSummary,
} from "@pluto/evals/core";
import { z } from "zod";

interface SkillRecord {
  slug: string;
  category: string;
  title: string;
  summary: string;
  description: string;
  license: string;
  rawContent: string;
}

interface EcosystemRecord {
  id: string;
  name: string;
  repo: string;
  skillFlag: string | null;
  category: string;
  license: string;
  summary: string;
  githubUrl: string;
  tags: string[];
}

const CATEGORY_ORDER = [
  "languages",
  "frontend",
  "backend",
  "mobile",
  "infra",
  "systems",
];

function resolveRepoRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "..", ".."),
    process.cwd(),
    path.resolve(process.cwd(), ".."),
  ];
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "skills")) &&
      fs.statSync(path.join(dir, "skills")).isDirectory()
    ) {
      return dir;
    }
  }
  return candidates[0];
}

function stripQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function extractSummary(body: string, fallback: string): string {
  const lines = body.split("\n");
  let pastH1 = false;
  const para: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!pastH1) {
      if (trimmed.startsWith("# ")) pastH1 = true;
      continue;
    }
    if (!trimmed) {
      if (para.length > 0) break;
      continue;
    }
    if (
      trimmed.startsWith("#") ||
      trimmed.startsWith("```") ||
      trimmed.startsWith("- ")
    ) {
      break;
    }
    para.push(trimmed);
  }
  return para.join(" ") || fallback;
}

function parseSkillFile(
  category: string,
  slug: string,
  rawContent: string
): SkillRecord {
  const normalized = rawContent.replace(/\r\n/g, "\n");
  let name = slug;
  let description = "";
  let license = "MIT";
  let body = normalized;

  if (normalized.startsWith("---\n")) {
    const endIdx = normalized.indexOf("\n---\n", 4);
    if (endIdx !== -1) {
      const yaml = normalized.slice(4, endIdx);
      body = normalized.slice(endIdx + 5).trim();
      for (const line of yaml.split("\n")) {
        const colonIdx = line.indexOf(":");
        if (colonIdx === -1 || line.startsWith("  ")) continue;
        const key = line.slice(0, colonIdx).trim();
        const val = stripQuotes(line.slice(colonIdx + 1).trim());
        if (key === "name" && val) name = val;
        if (key === "description") description = val;
        if (key === "license" && val) license = val;
      }
    }
  }

  let title = name;
  for (const line of body.split("\n")) {
    const t = line.trim();
    if (t.startsWith("# ")) {
      title = t.slice(2).trim();
      break;
    }
  }

  const summary = extractSummary(body, description);

  return {
    slug: name,
    category,
    title,
    summary,
    description,
    license,
    rawContent,
  };
}

function loadSkills(): SkillRecord[] {
  const skillsDir = path.join(resolveRepoRoot(), "skills");
  if (!fs.existsSync(skillsDir)) return [];

  const orderMap = new Map(CATEGORY_ORDER.map((c, idx) => [c, idx]));
  const records: SkillRecord[] = [];
  const categories = fs
    .readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort((a, b) => {
      const oa = orderMap.get(a) ?? 99;
      const ob = orderMap.get(b) ?? 99;
      return oa !== ob ? oa - ob : a.localeCompare(b);
    });

  for (const category of categories) {
    const catDir = path.join(skillsDir, category);
    const slugs = fs
      .readdirSync(catDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith("."))
      .map((d) => d.name)
      .sort();

    for (const slug of slugs) {
      const file = path.join(catDir, slug, "SKILL.md");
      if (!fs.existsSync(file)) continue;
      const raw = fs.readFileSync(file, "utf8");
      records.push(parseSkillFile(category, slug, raw));
    }
  }

  return records;
}

function loadEcosystem(): EcosystemRecord[] {
  const ecoFile = path.join(
    resolveRepoRoot(),
    "web",
    "src",
    "data",
    "ecosystem.json"
  );
  if (!fs.existsSync(ecoFile)) return [];
  try {
    const raw = fs.readFileSync(ecoFile, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EcosystemRecord[]) : [];
  } catch {
    return [];
  }
}

function loadEvalSuites(): {
  suiteCount: number;
  totalTasks: number;
  suites: SkillEvalBenchmarkSummary[];
} {
  const root = resolveRepoRoot();
  const evalsJsonFile = path.join(root, "web", "src", "generated", "evals.json");
  if (fs.existsSync(evalsJsonFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(evalsJsonFile, "utf8")) as {
        suiteCount?: number;
        totalTasks?: number;
        suites?: SkillEvalBenchmarkSummary[];
      };
      if (Array.isArray(parsed.suites)) {
        return {
          suiteCount: parsed.suiteCount ?? parsed.suites.length,
          totalTasks: parsed.totalTasks ?? 0,
          suites: parsed.suites,
        };
      }
    } catch (err) {
      console.error(
        "Pluto evals summary unavailable, computing from suites:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const suitesDir = path.join(root, "evals", "suites");
  if (!fs.existsSync(suitesDir)) {
    return { suiteCount: 0, totalTasks: 0, suites: [] };
  }

  const summaries: SkillEvalBenchmarkSummary[] = [];
  for (const entry of fs.readdirSync(suitesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(suitesDir, entry.name, "suite.json");
    if (!fs.existsSync(file)) continue;
    const suite = JSON.parse(fs.readFileSync(file, "utf8")) as EvalSuiteDefinition;
    summaries.push(scoreSuiteReplay(suite));
  }

  return {
    suiteCount: summaries.length,
    totalTasks: summaries.reduce((acc, s) => acc + s.taskCount, 0),
    suites: summaries,
  };
}

const server = new McpServer({
  name: "pluto-skills",
  version: "0.3.0",
});

server.registerTool(
  "search_skills",
  {
    description:
      "Search Pluto Core Agent Skills (and optionally upstream Ecosystem packs like Claude, Vercel, AI Video, UGC, and Image Gen) by keyword and/or category.",
    inputSchema: {
      query: z
        .string()
        .optional()
        .describe(
          "Optional search keyword across slug, title, summary, tags, or description."
        ),
      category: z
        .string()
        .optional()
        .describe(
          "Optional category filter (core: languages, frontend, backend, mobile, infra, systems; ecosystem: anthropic, vercel, ai-video, ugc, image-gen, misc)."
        ),
      includeExternal: z
        .boolean()
        .optional()
        .describe(
          "Set true to also include curated upstream ecosystem repos and npx skills add commands."
        ),
    },
  },
  async ({ query, category, includeExternal }) => {
    const q = (query ?? "").trim().toLowerCase();
    const cat = (category ?? "").trim().toLowerCase();
    const coreMatches = loadSkills()
      .filter((s) => {
        if (cat && s.category !== cat) return false;
        if (!q) return true;
        return (
          s.slug.toLowerCase().includes(q) ||
          s.title.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      })
      .map(({ slug, category: c, title, summary, description, license }) => ({
        source: "pluto",
        slug,
        category: c,
        title,
        summary,
        description,
        license,
      }));

    if (!includeExternal) {
      return {
        content: [
          { type: "text", text: JSON.stringify(coreMatches, null, 2) },
        ],
      };
    }

    const extMatches = loadEcosystem()
      .filter((item) => {
        if (cat && item.category !== cat) return false;
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.repo.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .map((item) => ({
        source: "upstream",
        ...item,
        installCommand: item.skillFlag
          ? `npx skills add ${item.repo} --skill ${item.skillFlag}`
          : `npx skills add ${item.repo}`,
      }));

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify([...coreMatches, ...extMatches], null, 2),
        },
      ],
    };
  }
);

server.registerTool(
  "get_skill",
  {
    description:
      "Retrieve the full SKILL.md markdown instructions for a Pluto skill slug.",
    inputSchema: {
      slug: z
        .string()
        .describe("Exact skill slug (e.g., nextjs, fastapi, flutter, go, cmd)."),
    },
  },
  async ({ slug }) => {
    const match = loadSkills().find((s) => s.slug === slug.trim());
    if (!match) {
      return {
        isError: true,
        content: [{ type: "text", text: `Skill '${slug}' not found.` }],
      };
    }
    return {
      content: [{ type: "text", text: match.rawContent }],
    };
  }
);

server.registerTool(
  "generate_agents_md",
  {
    description:
      "Assemble an AGENTS.md file for a selected list of Pluto skill slugs.",
    inputSchema: {
      skills: z
        .array(z.string())
        .describe("Skill slugs to include in the generated AGENTS.md."),
      repo: z
        .string()
        .optional()
        .describe("Optional GitHub owner/repo for npx skills add."),
    },
  },
  async ({ skills: slugs, repo }) => {
    const catalog = loadSkills();
    const chosen = slugs
      .map((slug) => catalog.find((item) => item.slug === slug.trim()))
      .filter((item): item is SkillRecord => Boolean(item));
    const cleanRepo = repo?.trim() || "asadalpha/pluto-ai";
    const names = chosen.map((s) => s.slug);

    const entries =
      chosen.length > 0
        ? chosen
            .map(
              (s) =>
                `- **${s.slug}** (\`${s.category}\`): ${s.description}\n  - Path: \`.agents/skills/${s.slug}/SKILL.md\``
            )
            .join("\n")
        : "- No matching skills provided.";

    const installCmd =
      names.length > 0
        ? `npx skills add ${cleanRepo} --skill ${names.join(" ")}`
        : `npx skills add ${cleanRepo}`;

    const md = `# AGENTS.md

Universal project instructions for coding agents.

## Active Skills (${chosen.length})

${entries}

## Install Skills

\`\`\`bash
${installCmd}
\`\`\`
`;

    return {
      content: [{ type: "text", text: md }],
    };
  }
);

server.registerTool(
  "audit_url",
  {
    description:
      "Audit a live deployment URL (with SSRF protection and security header checks) or public GitHub owner/repo for exposed secrets and production risks.",
    inputSchema: {
      target: z
        .string()
        .describe("Public https:// deployment URL or GitHub owner/repo slug."),
    },
  },
  async ({ target }) => {
    const clean = target.trim();
    if (/^https?:\/\//i.test(clean) && !parseGitHubRepoSlug(clean)) {
      const report = await auditLiveUrl(clean, { timeoutMs: 8000 });
      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
      };
    }
    if (parseGitHubRepoSlug(clean)) {
      const report = await auditGitHubRepo(clean);
      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
      };
    }
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: "Provide a valid https:// URL or public GitHub owner/repo.",
        },
      ],
    };
  }
);

server.registerTool(
  "audit_diff",
  {
    description:
      "Analyze a unified git diff or raw code snippet for test-rigging markers and security vulnerabilities.",
    inputSchema: {
      diff: z.string().optional().describe("Unified git diff string."),
      code: z.string().optional().describe("Raw source code or SQL snippet."),
      filename: z
        .string()
        .optional()
        .describe("Optional filename when auditing raw code."),
    },
  },
  async ({ diff, code, filename }) => {
    if (!diff?.trim() && !code?.trim()) {
      return {
        isError: true,
        content: [
          { type: "text", text: "Provide either a unified diff or code snippet." },
        ],
      };
    }
    const integrity = diff?.trim() ? analyzeDiffIntegrity(diff) : null;
    const files = diff?.trim()
      ? extractFilesFromUnifiedDiff(diff)
      : [{ path: filename?.trim() || "snippet.ts", content: code ?? "" }];
    const security = files.length > 0 ? auditFiles(files, "diff-audit") : null;
    return {
      content: [
        { type: "text", text: JSON.stringify({ integrity, security }, null, 2) },
      ],
    };
  }
);

server.registerTool(
  "get_skill_evals",
  {
    description:
      "Retrieve benchmark pass-rate and skill-lift telemetry across Pluto SKILL.md evaluation suites.",
    inputSchema: {
      slug: z
        .string()
        .optional()
        .describe("Optional skill slug to filter benchmark results (e.g., nextjs, fastapi)."),
    },
  },
  async ({ slug }) => {
    const evals = loadEvalSuites();
    if (slug?.trim()) {
      const match = evals.suites.find((s) => s.slug === slug.trim());
      if (!match) {
        return {
          isError: true,
          content: [
            { type: "text", text: `No eval suite found for '${slug.trim()}'.` },
          ],
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(match, null, 2) }],
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(evals, null, 2) }],
    };
  }
);

server.registerTool(
  "compile_context",
  {
    description:
      "Lint project instructions for context bloat/contradictions and compile AGENTS.md, CLAUDE.md, Cursor .mdc, Copilot, Gemini, and pluto.lock.json.",
    inputSchema: {
      projectName: z.string().optional().describe("Project display name."),
      instructionsMarkdown: z
        .string()
        .optional()
        .describe("Root instructions markdown to lint."),
      skills: z
        .array(z.string())
        .optional()
        .describe("Skill slugs to pin."),
      repo: z.string().optional().describe("Optional GitHub owner/repo slug."),
      targets: z
        .array(z.enum(["agents", "claude", "cursor", "copilot", "gemini"]))
        .optional()
        .describe("Target IDE outputs to emit."),
    },
  },
  async ({ projectName, instructionsMarkdown, skills, repo, targets }) => {
    const catalog = loadSkills();
    const requested =
      skills && skills.length > 0
        ? skills
        : ["nextjs", "typescript", "monochrome-editorial"];
    const chosen = requested
      .map((s) => catalog.find((item) => item.slug === s.trim()))
      .filter((item): item is SkillRecord => Boolean(item))
      .map((s) => ({
        slug: s.slug,
        category: s.category,
        title: s.title,
        description: s.description,
        digest: computeSyncDigest(s.rawContent),
      }));
    const report = compileContextBundle({
      projectName,
      instructionsMarkdown,
      selectedSkills: chosen,
      repoSlug: repo,
      targets: targets as ContextTargetId[] | undefined,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err: unknown) => {
  console.error("Pluto MCP server error:", err);
  process.exit(1);
});
