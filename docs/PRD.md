# Minimal Agent Skills Hub (Pluto) — Design & Architecture Plan

## 1. Vision & Core Concept

Build an ultra-minimal, fast, GitHub-backed web hub and open skill repository where developers and AI agents can discover, preview, and pull modular `SKILL.md` capabilities—covering **UI Generation**, **Language-Specific Engineering**, and **Backend Architecture**—wired together with the universal `AGENTS.md` standard.

> **NOTE — `AGENTS.md` vs `CLAUDE.md`**: `AGENTS.md` is the cross-platform open convention recognized by Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, and Antigravity. To support `CLAUDE.md`-first workflows cleanly, the repo and builder can include a 1-line `CLAUDE.md` containing `@AGENTS.md` (or a symlink) so both work seamlessly.

---

## 2. Available Open-Source Skills to Seed & Index

Based on the current open-source ecosystem around `agentskills.io` and `skills.sh`, we can curate, adapt, and reference existing verified repositories:

| Category | Source Repository | Notable Skills / Scope |
| :--- | :--- | :--- |
| **UI Generation** | [`anthropics/skills`](https://github.com/anthropics/skills) | `frontend-design` (anti-"AI slop" typography, bold aesthetics, motion, visual verification) |
| **React / Frontend** | [`vercel-labs/agent-skills`](https://github.com/vercel-labs/agent-skills) | `vercel-react-best-practices` (~70 performance, Next.js, bundle & waterfall rules) |
| **Full-Stack / Backend** | [`Jeffallan/claude-skills`](https://github.com/Jeffallan/claude-skills) | 72+ engineering skills (architecture, APIs, testing, databases, backend patterns) |
| **Cross-Platform Catalog** | [`VoltAgent/awesome-agent-skills`](https://github.com/VoltAgent/awesome-agent-skills) | 1,000+ community & official skills compatible with Claude Code, Codex, Gemini CLI, Cursor |
| **Large Skill Corpus** | [`sickn33/agentic-awesome-skills`](https://github.com/sickn33/agentic-awesome-skills) | 3,000+ reusable skills with structured discovery metadata |
| **Tool / MCP Actions** | [`ComposioHQ/awesome-claude-skills`](https://github.com/ComposioHQ/awesome-claude-skills) | Production skills wired to MCP gateways (GitHub, Slack, Jira, etc.) |

---

## 3. UI & Visual Design (Translated from Reference)

The reference establishes a stark, tactile monochrome editorial aesthetic—zero clutter, zero SaaS cards, zero rainbow badges.

```text
┌──────────────────────────────────────────────────────────────────────┐
│  [ Subtle WebGL / Canvas 3D Point-Cloud Terrain + Two Figures ]      │
│  [ Reaching Hands — representing Human ↔ Agent / Agent ↔ Agent ]     │
│                                                                      │
│                                                                      │
│  Give your agents                         ┌─────────────────┐        │
│  the skills                               │  Connect Agent  │        │
│  they need                                └─────────────────┘        │
│                                                                      │
│  ──────────────────────────────────────────────────────────────────  │
│  UI GENERATION       LANGUAGES           BACKEND        CONNECTION   │
│  Frontend Design     TypeScript Strict   FastAPI Arch   AGENTS.md    │
│  Motion & Shaders    Python Async        Next.js App    npx skills   │
│  Monochrome UI       Rust Idiomatic      Postgres/SQL   MCP Endpoint │
│  Tailwind System     Go Concurrency      Auth & JWT     llms.txt     │
│  A11y Audit          SQL Tuning          Docker Prod    GitHub Repo  │
└──────────────────────────────────────────────────────────────────────┘
```

### Visual Tokens & Details

- **Palette**:
  - Background: `#080808` (Obsidian) + subtle SVG `feTurbulence` film-grain overlay (`opacity: 0.04`).
  - Secondary Display Text: `#6E6E6E` ("Give your" / "the skills" / "they need").
  - Primary Highlight & Links: `#F5F5F5` ("agents" + directory link items).
  - Muted Section Headers: `#525252` (`11px`, uppercase, `letter-spacing: 0.08em`).
  - Primary CTA Button: Solid `#FFFFFF` fill, `#080808` text, `0px–2px` border radius.
- **Hero Visual**:
  - Interactive 3D point-cloud terrain + two silhouetted figures reaching out built with lightweight `THREE.Points` (or custom 2D Canvas dot projection) that gently breathes and responds to cursor parallax.
  - Clicking **"Connect Agent"** opens a minimal modal/drawer with one-click copy commands (`npx skills add ...`, MCP JSON config, or `AGENTS.md` bundle).
- **Interaction Model (Minimal, No Clutter)**:
  - **4-Column Index Grid** on the home screen—strictly matching the 4-column taxonomy in the reference.
  - **Search / Filter (`Cmd+K` or `/`)**: Minimal monochrome command palette to jump to any skill across hundreds of files without crowding the landing page.
  - **Skill Reader Drawer / Route (`/skills/[slug]`)**: Clean Markdown view of `SKILL.md` with:
    - Raw `SKILL.md` viewer & copy button.
    - One-liner install (`npx skills add <owner>/<repo> --skill <slug>`).
    - Toggle **"Add to AGENTS.md"** to assemble a custom `AGENTS.md` file in-browser.

---

## 4. Agent Connection Architecture

Expose 4 native connection layers directly from the same repository:

1. **Standard `SKILL.md` GitHub Repository (`npx skills` compatible)**
   Follow the `agentskills.io` spec so anyone can install skills immediately using Vercel's standard CLI:
   ```bash
   npx skills add <owner>/<repo>
   npx skills add <owner>/<repo> --skill frontend-design
   ```
2. **Universal `AGENTS.md` Generator**
   Users select a stack (e.g., `frontend-design` + `typescript-strict` + `fastapi-arch`) and export a ready-to-paste `AGENTS.md` containing baseline invariants + progressive-disclosure pointers to `.agents/skills/`.
3. **Agent-Native Endpoints (`llms.txt` + Raw Markdown)**
   - `GET /llms.txt` — Minimal plain-text manifest listing every skill name, description, and raw URL.
   - `GET /raw/[category]/[slug]/SKILL.md` — Pure `text/markdown` response with zero HTML overhead.
4. **Remote / Local MCP Server (`skills-mcp`)**
   A lightweight TypeScript/Node MCP server exposing 3 tools:
   - `search_skills(query, category)`
   - `get_skill(slug)`
   - `generate_agents_md(skills[])`

---

## 5. Monorepo Structure (`pluto`)

```text
pluto/
├── AGENTS.md                   # Root baseline instructions for contributors & agents
├── CLAUDE.md                   # 1-line `@AGENTS.md` pointer for compatibility
├── docs/
│   └── PRD.md                  # Product & Architecture Plan
├── skills/                     # Standard Agent Skills (discovered by `npx skills`)
│   ├── ui/
│   ├── languages/
│   └── backend/
├── mcp/                        # Lightweight MCP server exposing search/get/bundle tools
│   └── src/index.ts
└── web/                        # Next.js App Router site
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx            # Particle hero + 4-column skill index
    │   │   ├── skills/[slug]/      # Minimal SKILL.md reader
    │   │   ├── llms.txt/route.ts   # Machine-readable catalog
    │   │   ├── raw/[...slug]/      # Raw markdown endpoint
    │   │   └── api/mcp/route.ts    # Optional Streamable HTTP MCP endpoint
    │   └── components/
    │       ├── ParticleHero.tsx    # Point-cloud terrain + reaching figures
    │       ├── CommandSearch.tsx   # Cmd+K skill finder
    │       └── AgentsMdModal.tsx   # Connect Agent / AGENTS.md exporter
    └── package.json
```

---

## 6. Phased Execution Plan

- **Phase 1 — Repository & Skill Standard (`AGENTS.md` + `SKILL.md`)**: Initialize repo structure, root `AGENTS.md`, frontmatter validator, and author/curate initial 12–15 high-signal skills across UI Generation, Languages, and Backend.
- **Phase 2 — Minimalist UI & Particle Hero (`web/`)**: Build the `#080808` monochrome Next.js site with film-grain texture, custom point-cloud particle hero, two-tone headline + stark white CTA, 4-column directory index, `Cmd+K` search, and `SKILL.md` reader view.
- **Phase 3 — Agent Connections (`llms.txt`, `AGENTS.md` Builder, MCP)**: Wire build-time indexing of `skills/**/SKILL.md` into `/llms.txt`, `/raw/...`, client-side `AGENTS.md` bundler, and the `mcp/` server + "Connect Agent" modal.
- **Phase 4 — Verification & GitHub Launch**: Test `npx skills add`, verify MCP server, visually inspect particle hero and responsive 4-column layout, push to GitHub, and deploy `web/`.
