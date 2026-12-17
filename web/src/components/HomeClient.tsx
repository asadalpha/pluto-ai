"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AiArchitectureAnim } from "@/components/AiArchitectureAnim";
import { ParticleHero } from "@/components/ParticleHero";
import { usePluto } from "@/components/PlutoContext";
import { SkillsGrid } from "@/components/SkillsGrid";
import type { SkillSummary } from "@/lib/types";

const VIEW_STORAGE_KEY = "pluto:home-view:v1";
const VIEW_SYNC_EVENT = "pluto:home-view-sync";

function subscribeViewMode(cb: () => void) {
  window.addEventListener(VIEW_SYNC_EVENT, cb);
  return () => window.removeEventListener(VIEW_SYNC_EVENT, cb);
}

function readViewMode(): "index" | "grid" {
  try {
    return window.sessionStorage.getItem(VIEW_STORAGE_KEY) === "grid"
      ? "grid"
      : "index";
  } catch {
    return "index";
  }
}

const SHORT_TITLES: Record<string, string> = {
  nextjs: "Next.js",
  tailwindcss: "Tailwind CSS",
  android: "Android & Compose",
  linux: "Linux & Bash",
  cmd: "CMD & PowerShell",
  "monochrome-editorial": "Monochrome UI",
  "motion-canvas": "Motion Canvas",
  "postgres-sql": "PostgreSQL & SQL",
  "api-design": "API Design",
  "auth-security": "Auth & Security",
  "ci-cd": "CI/CD Pipelines",
};

function displayLabel(skill: SkillSummary): string {
  return SHORT_TITLES[skill.slug] ?? skill.title;
}

const WHY_PILLARS = [
  {
    code: "01 / PROGRESSIVE DISCLOSURE",
    title: "Zero Context Bloat",
    body: "Dumping 10,000 lines of rules into a single prompt wastes context and confuses attention. Agents read ~50-token YAML frontmatter upfront and load the full SKILL.md only when a matching task triggers.",
  },
  {
    code: "02 / PORTABLE STANDARD",
    title: "One File, Every Agent",
    body: "Written once in open agentskills.io + AGENTS.md format, every skill works identically across Claude Code, Codex, Cursor, Gemini CLI, Copilot, and Antigravity via npx skills add or MCP.",
  },
  {
    code: "03 / VERSIONED INVARIANTS",
    title: "Stop Outdated Hallucinations",
    body: "Pin exact modern boundaries—Next.js 16 proxy.ts, Tailwind v4 @theme, Go %w error wrapping, or Windows PowerShell chaining—directly inside git alongside your codebase.",
  },
] as const;

export function HomeClient({ skills }: { skills: SkillSummary[] }) {
  const { selectedSlugs, setSearchOpen, openConnect } = usePluto();
  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    readViewMode,
    () => "index"
  );
  const [hoveredSkill, setHoveredSkill] = useState<SkillSummary | null>(null);

  const setViewMode = useCallback((mode: "index" | "grid") => {
    try {
      window.sessionStorage.setItem(VIEW_STORAGE_KEY, mode);
      window.dispatchEvent(new Event(VIEW_SYNC_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const byCategory = (category: SkillSummary["category"]) =>
    skills.filter((s) => s.category === category);

  const renderSkillLink = (skill: SkillSummary) => {
    const inStack = selectedSlugs.includes(skill.slug);
    return (
      <li key={skill.slug}>
        <Link
          href={`/skills/${skill.slug}`}
          title={skill.summary}
          onMouseEnter={() => setHoveredSkill(skill)}
          onMouseLeave={() =>
            setHoveredSkill((cur) => (cur?.slug === skill.slug ? null : cur))
          }
          onFocus={() => setHoveredSkill(skill)}
          onBlur={() =>
            setHoveredSkill((cur) => (cur?.slug === skill.slug ? null : cur))
          }
          className="group inline-flex items-center gap-2 text-[13.5px] leading-[1.9] text-[#E5E5E5] transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
        >
          <span>{displayLabel(skill)}</span>
          {inStack && (
            <span
              title="In AGENTS.md stack"
              className="inline-block h-1 w-1 rounded-full bg-[#737373] transition-colors group-hover:bg-[#FFFFFF]"
            />
          )}
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      {/* Top quiet header overlaid on hero sky */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1100px] items-center justify-between px-6 pt-6 sm:px-10">
        <Link
          href="/"
          className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#737373] hover:text-[#F5F5F5] transition-colors"
        >
          Pluto
        </Link>

        <nav
          aria-label="Global actions"
          className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em]"
        >
          <Link
            href="/skills"
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
          >
            All Skills
          </Link>
          <Link
            href="/ecosystem"
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
          >
            Ecosystem
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
          >
            Search ⌘K
          </button>
          <button
            type="button"
            onClick={() => openConnect("agents")}
            className="text-[#737373] hover:text-[#F5F5F5] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#F5F5F5]"
          >
            AGENTS.md ({selectedSlugs.length})
          </button>
        </nav>
      </header>

      {/* Bayer-dithered point-cloud terrain + reaching figures */}
      <div className="-mt-11">
        <ParticleHero />
      </div>

      {/* Main editorial headline + CTA + Index / Grid directory */}
      <main className="relative z-20 mx-auto -mt-14 w-full max-w-[1100px] flex-1 px-6 pb-20 sm:-mt-20 sm:px-10">
        <section className="pluto-animate-rise flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="text-[36px] font-normal leading-[1.06] tracking-[-0.03em] sm:text-[46px]">
            <span className="text-[#6E6E6E]">Give your </span>
            <span className="text-[#F5F5F5]">agents</span>
            <br />
            <span className="text-[#6E6E6E]">the skills</span>
            <br />
            <span className="text-[#6E6E6E]">they need</span>
          </h1>

          <div className="flex items-center gap-3 pb-1">
            <button
              type="button"
              onClick={() => openConnect("cli")}
              className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-5 py-2.5 text-[13px] font-medium tracking-[-0.01em] text-[#080808] transition-all duration-150 hover:bg-[#E4E4E4] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
            >
              Connect Agent
            </button>
          </div>
        </section>

        {/* Dithered hairline separator & view toggle */}
        <section
          aria-label="Skills Directory"
          className="pluto-animate-rise-delay mt-16 sm:mt-20"
        >
          <div className="pluto-dither-rule mb-8" />

          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              {viewMode === "index" && hoveredSkill ? (
                <p className="truncate text-[12.5px] text-[#A3A3A3]">
                  <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#F5F5F5]">
                    {hoveredSkill.slug}
                  </span>{" "}
                  — {hoveredSkill.summary}
                </p>
              ) : (
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
                  {viewMode === "index"
                    ? `Index · ${skills.length} Skills · Hover any skill to inspect`
                    : `Grid · ${skills.length} Skills`}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-4 font-mono text-[11px] uppercase tracking-[0.08em]">
              <div
                role="group"
                aria-label="Directory layout"
                className="flex items-center rounded-[2px] border border-white/[0.1] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("index")}
                  className={`cursor-pointer rounded-[1px] px-2.5 py-0.5 transition-colors ${
                    viewMode === "index"
                      ? "bg-white/14 text-[#F5F5F5]"
                      : "text-[#737373] hover:text-[#D4D4D4]"
                  }`}
                >
                  Index
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`cursor-pointer rounded-[1px] px-2.5 py-0.5 transition-colors ${
                    viewMode === "grid"
                      ? "bg-white/14 text-[#F5F5F5]"
                      : "text-[#737373] hover:text-[#D4D4D4]"
                  }`}
                >
                  Grid
                </button>
              </div>

              <Link
                href="/skills"
                className="hidden text-[#737373] hover:text-[#F5F5F5] transition-colors sm:inline"
              >
                /skills ↗
              </Link>
            </div>
          </div>

          {viewMode === "index" ? (
            <div className="grid grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {/* Column 1: Languages + Systems */}
              <div className="space-y-7">
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Languages
                  </h2>
                  <ul>{byCategory("languages").map(renderSkillLink)}</ul>
                </div>
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Systems &amp; CLI
                  </h2>
                  <ul>{byCategory("systems").map(renderSkillLink)}</ul>
                </div>
              </div>

              {/* Column 2: Frontend + Infrastructure */}
              <div className="space-y-7">
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Frontend
                  </h2>
                  <ul>{byCategory("frontend").map(renderSkillLink)}</ul>
                </div>
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Infrastructure
                  </h2>
                  <ul>{byCategory("infra").map(renderSkillLink)}</ul>
                </div>
              </div>

              {/* Column 3: Backend + Mobile */}
              <div className="space-y-7">
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Backend
                  </h2>
                  <ul>{byCategory("backend").map(renderSkillLink)}</ul>
                </div>
                <div>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                    Mobile
                  </h2>
                  <ul>{byCategory("mobile").map(renderSkillLink)}</ul>
                </div>
              </div>

              {/* Column 4: Connection */}
              <div>
                <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                  Connection
                </h2>
                <ul className="text-[13.5px] leading-[1.9] text-[#E5E5E5]">
                  <li>
                    <button
                      type="button"
                      onClick={() => openConnect("agents")}
                      className="cursor-pointer transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      AGENTS.md Builder
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openConnect("cli")}
                      className="cursor-pointer transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      npx skills CLI
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => openConnect("mcp")}
                      className="cursor-pointer transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      MCP Endpoint
                    </button>
                  </li>
                  <li>
                    <a
                      href="/llms.txt"
                      className="inline-block transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      llms.txt
                    </a>
                  </li>
                  <li>
                    <Link
                      href="/skills"
                      className="inline-block transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      All Skills Grid
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/ecosystem"
                      className="inline-block transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      Ecosystem &amp; Creative ↗
                    </Link>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(true)}
                      className="cursor-pointer transition-all duration-150 hover:translate-x-0.5 hover:text-[#FFFFFF]"
                    >
                      Command Search (⌘K)
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <SkillsGrid skills={skills} />
          )}
        </section>

        {/* Why Skills Matter — concise monochrome editorial architecture */}
        <section
          aria-labelledby="why-skills-heading"
          className="mt-20 pt-2 sm:mt-24"
        >
          <div className="pluto-dither-rule mb-10" />

          <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.09em] text-[#737373]">
                Why Skills Matter
              </p>
              <h2
                id="why-skills-heading"
                className="mt-3 text-[24px] font-normal leading-[1.2] tracking-[-0.025em] text-[#F5F5F5] sm:text-[30px]"
              >
                <span className="text-[#6E6E6E]">Prompts forget. </span>
                <span>Modular SKILL.md files</span>
                <span className="text-[#6E6E6E]">
                  {" "}
                  keep agents sharp without bloating context.
                </span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => openConnect("agents")}
              className="w-fit cursor-pointer rounded-[2px] border border-white/15 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.07em] text-[#D4D4D4] transition-colors hover:border-white/40 hover:text-[#FFFFFF]"
            >
              Build AGENTS.md →
            </button>
          </div>

          <div className="mb-6">
            <AiArchitectureAnim />
          </div>

          <div className="grid grid-cols-1 gap-px border border-white/[0.09] bg-white/[0.09] md:grid-cols-3">
            {WHY_PILLARS.map((pillar) => (
              <div
                key={pillar.code}
                className="flex flex-col justify-between bg-[#080808] p-6 transition-colors hover:bg-[#0D0D0D]"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.09em] text-[#737373]">
                    {pillar.code}
                  </span>
                  <h3 className="mt-3 text-[17px] font-medium tracking-[-0.015em] text-[#F5F5F5]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-[13.5px] leading-[1.65] text-[#8E8E8E]">
                    {pillar.body}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* 3-stage Progressive Disclosure Strip */}
          <div className="mt-4 grid grid-cols-1 gap-px border border-white/[0.08] bg-white/[0.08] sm:grid-cols-3 font-mono text-[11px]">
            <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-3 text-[#8E8E8E]">
              <span>01 · DISCOVER (YAML)</span>
              <span className="text-[#F5F5F5]">~50 TOKENS</span>
            </div>
            <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-3 text-[#8E8E8E]">
              <span>02 · ACTIVATE (SKILL.MD)</span>
              <span className="text-[#F5F5F5]">ON DEMAND</span>
            </div>
            <div className="flex items-center justify-between bg-[#0A0A0A] px-4 py-3 text-[#8E8E8E]">
              <span>03 · VERIFY (CLI GATES)</span>
              <span className="text-[#F5F5F5]">ZERO DRIFT</span>
            </div>
          </div>
        </section>
      </main>

      {/* Ultra-quiet footer */}
      <footer className="mx-auto flex w-full max-w-[1100px] items-center justify-between border-t border-white/[0.06] px-6 py-6 font-mono text-[11px] text-[#666666] sm:px-10">
        <span>PLUTO · {skills.length} SKILLS · MIT</span>
        <span>AGENTSKILLS.IO COMPATIBLE</span>
      </footer>
    </div>
  );
}
