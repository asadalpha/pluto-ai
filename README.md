# Pluto

Minimal, GitHub-backed Agent Skills Hub and open `SKILL.md` repository.

## Install Skills

```bash
npx skills add asadalpha/pluto-ai
npx skills add asadalpha/pluto-ai --skill nextjs fastapi
```

## Monorepo Structure

- `skills/` — 20 MIT-licensed `SKILL.md` skills across 6 categories (`languages`, `frontend`, `backend`, `mobile`, `infra`, `systems`).
- `web/` — Next.js App Router monochrome hub (`/`, `/skills`, `/ecosystem`, `/skills/[slug]`, `/llms.txt`, `/raw/...`, `/api/mcp`).
- `mcp/` — Local stdio MCP server exposing `search_skills`, `get_skill`, and `generate_agents_md`.
- `scripts/` — Skill frontmatter validator, index generator, and MCP verification tests.

## Development

```bash
pnpm install
pnpm dev
```

Verify everything:

```bash
pnpm validate:skills
pnpm mcp:build
pnpm test:mcp
pnpm lint
pnpm build
```
