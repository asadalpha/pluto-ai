# Pluto — Agent Instructions

Pluto is an ultra-minimal, GitHub-backed Agent Skills Hub and open `SKILL.md` repository.

## Monorepo Layout

- `docs/PRD.md` — Product and architecture plan.
- `skills/` — Standard `agentskills.io` `SKILL.md` packages organized across 6 categories (`languages/`, `frontend/`, `backend/`, `mobile/`, `infra/`, `systems/`), discoverable by `npx skills add`.
- `web/` — Next.js (App Router, TypeScript, Tailwind CSS) monochrome editorial web hub, `/llms.txt`, `/raw/...`, and optional Streamable HTTP MCP route.
- `mcp/` — Lightweight TypeScript MCP server exposing `search_skills`, `get_skill`, and `generate_agents_md`.

## Conventions

- Package manager: `pnpm` workspaces (`web`, `mcp`).
- Every skill in `skills/<category>/<slug>/SKILL.md` MUST follow the `agentskills.io` YAML frontmatter spec (`name` matching folder name, `description` <= 1024 chars, optional `license` and `metadata`).
- Keep UI strictly monochrome editorial (`#080808` background, `#F5F5F5` primary links, `#6E6E6E` secondary display text, `#525252` uppercase section headers, `#FFFFFF` primary CTA).
- After edits to `web/`, run `pnpm lint` and `pnpm build` from the root to verify.
