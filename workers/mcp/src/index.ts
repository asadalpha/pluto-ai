import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import skillsJson from "../../../web/src/generated/skills.json";
import ecosystemJson from "../../../web/src/data/ecosystem.json";

interface SkillRecord {
  slug: string;
  title: string;
  category: string;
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

const DEFAULT_REPO = "asadalpha/pluto-ai";
const CORE_SKILLS = skillsJson as SkillRecord[];
const ECOSYSTEM_SKILLS = ecosystemJson as EcosystemRecord[];

function searchSkillsCatalog(
  query?: string,
  category?: string,
  includeExternal?: boolean
) {
  const q = (query ?? "").trim().toLowerCase();
  const cat = (category ?? "").trim().toLowerCase();

  const coreMatches = CORE_SKILLS.filter((s) => {
    if (cat && s.category !== cat) return false;
    if (!q) return true;
    return (
      s.slug.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.summary.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  }).map(({ slug, category: c, title, summary, description, license }) => ({
    source: "pluto" as const,
    slug,
    category: c,
    title,
    summary,
    description,
    license,
  }));

  if (!includeExternal) {
    return coreMatches;
  }

  const extMatches = ECOSYSTEM_SKILLS.filter((item) => {
    if (cat && item.category !== cat) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.repo.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  }).map((item) => ({
    source: "upstream" as const,
    ...item,
    installCommand: item.skillFlag
      ? `npx skills add ${item.repo} --skill ${item.skillFlag}`
      : `npx skills add ${item.repo}`,
  }));

  return [...coreMatches, ...extMatches];
}

function buildAgentsMarkdown(slugs: string[], repo?: string): string {
  const chosen = slugs
    .map((slug) => CORE_SKILLS.find((item) => item.slug === slug.trim()))
    .filter((item): item is SkillRecord => Boolean(item));
  const cleanRepo = repo?.trim() || DEFAULT_REPO;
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

  return `# AGENTS.md

Universal project instructions for coding agents.

## Active Skills (${chosen.length})

${entries}

## Install Skills

\`\`\`bash
${installCmd}
\`\`\`
`;
}

function createServer(): McpServer {
  const server = new McpServer({
    name: "pluto-skills",
    version: "0.2.0",
  });

  server.registerTool(
    "search_skills",
    {
      description:
        "Search Pluto Core Agent Skills (and optionally upstream Ecosystem packs like Claude, Vercel, AI Video, UGC, and Image Gen) by keyword and/or category.",
      inputSchema: z.object({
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
      }),
    },
    async ({ query, category, includeExternal }) => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            searchSkillsCatalog(query, category, includeExternal),
            null,
            2
          ),
        },
      ],
    })
  );

  server.registerTool(
    "get_skill",
    {
      description:
        "Retrieve the full SKILL.md markdown instructions for a Pluto skill slug.",
      inputSchema: z.object({
        slug: z
          .string()
          .describe("Exact skill slug (e.g., nextjs, fastapi, flutter, go, cmd)."),
      }),
    },
    async ({ slug }) => {
      const match = CORE_SKILLS.find((s) => s.slug === slug.trim());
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
      inputSchema: z.object({
        skills: z
          .array(z.string())
          .describe("Skill slugs to include in the generated AGENTS.md."),
        repo: z
          .string()
          .optional()
          .describe("Optional GitHub owner/repo for npx skills add."),
      }),
    },
    async ({ skills, repo }) => ({
      content: [
        {
          type: "text",
          text: buildAgentsMarkdown(skills, repo),
        },
      ],
    })
  );

  return server;
}

const mcpHandler = createMcpHandler(createServer, {
  route: "/mcp",
  corsOptions: {
    origin: "*",
    methods: "GET, POST, DELETE, OPTIONS",
    headers: "Content-Type, Accept, mcp-session-id, mcp-protocol-version",
  },
});

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Expose a human/agent-readable metadata card at root while routing POST / to /mcp.
    if (url.pathname === "/" && request.method === "GET") {
      return Response.json(
        {
          name: "pluto-mcp",
          version: "0.2.0",
          protocol: "MCP Streamable HTTP",
          endpoint: `${url.origin}/mcp`,
          skillCount: CORE_SKILLS.length,
          ecosystemCount: ECOSYSTEM_SKILLS.length,
          tools: ["search_skills", "get_skill", "generate_agents_md"],
          repository: `https://github.com/${DEFAULT_REPO}`,
        },
        {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=300",
          },
        }
      );
    }

    if (url.pathname === "/") {
      const mcpUrl = new URL(request.url);
      mcpUrl.pathname = "/mcp";
      const forwarded = new Request(mcpUrl.toString(), request);
      return mcpHandler(forwarded, env, ctx);
    }

    return mcpHandler(request, env, ctx);
  },
} satisfies ExportedHandler;
