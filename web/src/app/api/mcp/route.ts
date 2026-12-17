import { searchEcosystemSkills } from "@/data/ecosystem";
import {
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

    return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
  }

  return jsonRpcError(id, -32601, `Method not found: ${method ?? "(none)"}`);
}
