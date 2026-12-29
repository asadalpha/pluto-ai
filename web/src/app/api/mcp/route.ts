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
import { analyzeDiffIntegrity } from "@pluto/evals/core";
import { searchEcosystemSkills } from "@/data/ecosystem";
import { getEvalSuiteBySlug, getEvalsIndex } from "@/lib/evals";
import {
  getAllSkillDocuments,
  getAllSkillSummaries,
  getSkillBySlug,
} from "@/lib/skills";
import { buildAgentsMd, DEFAULT_GITHUB_REPO } from "@/lib/types";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Mcp-Session-Id, MCP-Protocol-Version",
};

const TOOLS = [
  {
    name: "search_skills",
    description:
      "Search Pluto Core Agent Skills (and optionally upstream Ecosystem packs like Claude, Vercel, AI Video, UGC, and Image Gen) by keyword and/or category.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional keyword to match skill slug, title, summary, tags, or description.",
        },
        category: {
          type: "string",
          description:
            "Optional category filter (core: languages, frontend, backend, mobile, infra, systems; ecosystem: anthropic, vercel, ai-video, ugc, image-gen, misc).",
        },
        includeExternal: {
          type: "boolean",
          description:
            "Set true to also include curated upstream ecosystem repos and npx skills add commands.",
        },
      },
    },
  },
  {
    name: "get_skill",
    description:
      "Fetch the full SKILL.md instructions and metadata for a skill by slug.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description:
            "Exact skill slug (e.g., nextjs, fastapi, flutter, go, cmd).",
        },
      },
      required: ["slug"],
    },
  },
  {
    name: "generate_agents_md",
    description:
      "Generate a ready-to-paste AGENTS.md bundle for a selected list of Pluto skill slugs.",
    inputSchema: {
      type: "object",
      properties: {
        skills: {
          type: "array",
          items: { type: "string" },
          description: "Array of skill slugs to include in AGENTS.md.",
        },
        repo: {
          type: "string",
          description:
            "Optional GitHub owner/repo for npx skills add instructions.",
        },
      },
      required: ["skills"],
    },
  },
  {
    name: "audit_url",
    description:
      "Audit a live deployment URL (with SSRF protection and header inspection) or public GitHub owner/repo for security issues.",
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description: "Public https:// URL or GitHub owner/repo slug.",
        },
      },
      required: ["target"],
    },
  },
  {
    name: "audit_diff",
    description:
      "Analyze a unified git diff or code snippet for verification tampering and security findings.",
    inputSchema: {
      type: "object",
      properties: {
        diff: { type: "string", description: "Unified git diff text." },
        code: { type: "string", description: "Raw source code or SQL." },
        filename: { type: "string", description: "Optional file path for raw code." },
      },
    },
  },
  {
    name: "get_skill_evals",
    description:
      "Fetch skill evaluation benchmarks comparing raw baseline pass rates vs with SKILL.md.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Optional skill slug filter (e.g., nextjs, fastapi).",
        },
      },
    },
  },
  {
    name: "compile_context",
    description:
      "Lint instructions for bloat/contradictions and compile AGENTS.md, CLAUDE.md, Cursor .mdc, Copilot, Gemini, and pluto.lock.json.",
    inputSchema: {
      type: "object",
      properties: {
        projectName: { type: "string", description: "Project display name." },
        instructionsMarkdown: { type: "string", description: "Root instruction markdown to lint." },
        skills: {
          type: "array",
          items: { type: "string" },
          description: "Skill slugs to pin.",
        },
        repo: { type: "string", description: "GitHub owner/repo slug." },
      },
    },
  },
];

function jsonRpcOk(id: string | number | null | undefined, result: unknown) {
  return Response.json(
    { jsonrpc: "2.0", id: id ?? null, result },
    { status: 200, headers: CORS_HEADERS }
  );
}

function jsonRpcError(
  id: string | number | null | undefined,
  code: number,
  message: string
) {
  return Response.json(
    {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message },
    },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const skills = getAllSkillSummaries();
  return Response.json(
    {
      name: "pluto-skills-mcp",
      version: "1.0.0",
      protocol: "MCP JSON-RPC 2.0 over HTTP POST",
      skillCount: skills.length,
      tools: TOOLS.map((t) => t.name),
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  let payload: JsonRpcRequest;
  try {
    payload = (await request.json()) as JsonRpcRequest;
  } catch {
    return jsonRpcError(null, -32700, "Parse error: invalid JSON body.");
  }

  const { id, method, params } = payload;

  if (method === "notifications/initialized" || id === undefined) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === "initialize") {
    const requestedVersion =
      typeof params?.protocolVersion === "string"
        ? params.protocolVersion
        : "2025-03-26";
    const protocolVersion =
      requestedVersion === "2024-11-05" || requestedVersion === "2025-03-26"
        ? requestedVersion
        : "2025-03-26";

    return jsonRpcOk(id, {
      protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: "pluto-skills", version: "1.0.0" },
    });
  }

  if (method === "ping") {
    return jsonRpcOk(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcOk(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const toolName = typeof params?.name === "string" ? params.name : "";
    const args =
      params?.arguments && typeof params.arguments === "object"
        ? (params.arguments as Record<string, unknown>)
        : {};

    if (toolName === "search_skills") {
      const q =
        typeof args.query === "string" ? args.query.trim().toLowerCase() : "";
      const category =
        typeof args.category === "string"
          ? args.category.trim().toLowerCase()
          : "";
      const includeExternal = args.includeExternal === true;

      const all = getAllSkillSummaries();
      const coreMatches = all
        .filter((s) => {
          if (category && s.category !== category) return false;
          if (!q) return true;
          return (
            s.slug.toLowerCase().includes(q) ||
            s.title.toLowerCase().includes(q) ||
            s.summary.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q)
          );
        })
        .map((s) => ({ source: "pluto" as const, ...s }));

      if (!includeExternal) {
        return jsonRpcOk(id, {
          content: [
            { type: "text", text: JSON.stringify(coreMatches, null, 2) },
          ],
        });
      }

      const externalMatches = searchEcosystemSkills(q, category).map((e) => ({
        source: "upstream" as const,
        ...e,
      }));

      return jsonRpcOk(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              [...coreMatches, ...externalMatches],
              null,
              2
            ),
          },
        ],
      });
    }

    if (toolName === "get_skill") {
      const slug = typeof args.slug === "string" ? args.slug.trim() : "";
      if (!slug) {
        return jsonRpcError(id, -32602, "Missing required argument: slug");
      }
      const doc = getSkillBySlug(slug);
      if (!doc) {
        return jsonRpcOk(id, {
          isError: true,
          content: [{ type: "text", text: `Skill '${slug}' not found.` }],
        });
      }
      return jsonRpcOk(id, {
        content: [{ type: "text", text: doc.rawContent }],
      });
    }

    if (toolName === "generate_agents_md") {
      const slugs = Array.isArray(args.skills)
        ? args.skills.filter((item): item is string => typeof item === "string")
        : [];
      const repo =
        typeof args.repo === "string" && args.repo.trim()
          ? args.repo.trim()
          : DEFAULT_GITHUB_REPO;

      const all = getAllSkillSummaries();
      const chosen = slugs
        .map((s) => all.find((item) => item.slug === s))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      const markdown = buildAgentsMd(chosen, repo);
      return jsonRpcOk(id, {
        content: [{ type: "text", text: markdown }],
      });
    }

    if (toolName === "audit_url") {
      const target = typeof args.target === "string" ? args.target.trim() : "";
      if (!target) {
        return jsonRpcError(id, -32602, "Missing required argument: target");
      }
      if (/^https?:\/\//i.test(target) && !parseGitHubRepoSlug(target)) {
        const report = await auditLiveUrl(target, { timeoutMs: 8000 });
        return jsonRpcOk(id, {
          content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        });
      }
      if (parseGitHubRepoSlug(target)) {
        const report = await auditGitHubRepo(target);
        return jsonRpcOk(id, {
          content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        });
      }
      return jsonRpcOk(id, {
        isError: true,
        content: [
          {
            type: "text",
            text: "Provide a valid https:// URL or public GitHub owner/repo.",
          },
        ],
      });
    }

    if (toolName === "audit_diff") {
      const diff = typeof args.diff === "string" ? args.diff : "";
      const code = typeof args.code === "string" ? args.code : "";
      const filename =
        typeof args.filename === "string" && args.filename.trim()
          ? args.filename.trim()
          : "snippet.ts";
      if (!diff.trim() && !code.trim()) {
        return jsonRpcError(id, -32602, "Provide either diff or code argument");
      }
      const integrity = diff.trim() ? analyzeDiffIntegrity(diff) : null;
      const files = diff.trim()
        ? extractFilesFromUnifiedDiff(diff)
        : [{ path: filename, content: code }];
      const security =
        files.length > 0 ? auditFiles(files, "diff-audit") : null;
      return jsonRpcOk(id, {
        content: [
          { type: "text", text: JSON.stringify({ integrity, security }, null, 2) },
        ],
      });
    }

    if (toolName === "get_skill_evals") {
      const slug = typeof args.slug === "string" ? args.slug.trim() : "";
      if (slug) {
        const match = getEvalSuiteBySlug(slug);
        if (!match) {
          return jsonRpcOk(id, {
            isError: true,
            content: [
              { type: "text", text: `No eval suite found for '${slug}'.` },
            ],
          });
        }
        return jsonRpcOk(id, {
          content: [{ type: "text", text: JSON.stringify(match, null, 2) }],
        });
      }
      return jsonRpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(getEvalsIndex(), null, 2) }],
      });
    }

    if (toolName === "compile_context") {
      const allDocs = getAllSkillDocuments();
      const requested = Array.isArray(args.skills)
        ? args.skills.filter((item): item is string => typeof item === "string")
        : ["nextjs", "typescript", "monochrome-editorial"];
      const chosen = requested
        .map((s) => allDocs.find((d) => d.slug === s.trim()))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .map((d) => ({
          slug: d.slug,
          category: d.category,
          title: d.title,
          description: d.description,
          digest: computeSyncDigest(d.rawContent),
        }));
      const report = compileContextBundle({
        projectName:
          typeof args.projectName === "string" ? args.projectName : undefined,
        instructionsMarkdown:
          typeof args.instructionsMarkdown === "string"
            ? args.instructionsMarkdown
            : undefined,
        selectedSkills: chosen,
        repoSlug: typeof args.repo === "string" ? args.repo : undefined,
        targets: Array.isArray(args.targets)
          ? (args.targets.filter((t): t is ContextTargetId =>
              ["agents", "claude", "cursor", "copilot", "gemini"].includes(
                String(t)
              )
            ))
          : undefined,
      });
      return jsonRpcOk(id, {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
      });
    }

    return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
  }

  return jsonRpcError(id, -32601, `Method not found: ${method ?? "(none)"}`);
}
