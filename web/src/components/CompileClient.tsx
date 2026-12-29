"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  compileContextBundle,
  computeSyncDigest,
  type ContextTargetId,
} from "@pluto/context/core";
import { usePluto } from "@/components/PlutoContext";
import { CATEGORY_CONFIGS } from "@/lib/types";

const BLOATED_SAMPLE_MD = [
  "# Engineering Instructions",
  "- Always use pnpm workspaces across packages.",
  "- Also use npm install when running scripts locally.",
  "- Use App Router for dashboard views, and use Pages Router for marketing views.",
  "- Prefer vitest for API unit tests, and use jest for integration suites.",
  "",
  "# Engineering Instructions",
  "- Read `src/legacy/missing-config.ts` before making changes.",
  "",
  "```ts",
  ...Array.from({ length: 16 }, (_, i) => `export const step_${i} = "inline example line ${i}";`),
  "```",
  "",
  "```ts",
  ...Array.from({ length: 15 }, (_, i) => `export const helper_${i} = () => ${i};`),
  "```",
].join("\n");

const CLEAN_SAMPLE_MD = [
  "- Package manager: use `pnpm` workspaces cleanly.",
  "- Verify changes with `pnpm lint` and `pnpm build` after edits.",
  "- Keep all UI monochrome (`#080808` Obsidian background, `#F5F5F5` primary ink).",
].join("\n");

export function CompileClient() {
  const {
    skills,
    selectedSlugs,
    toggleSkill,
    repoSlug,
    setRepoSlug,
    setSearchOpen,
    openConnect,
  } = usePluto();

  const [projectName, setProjectName] = useState("Pluto Workspace");
  const [instructionsMarkdown, setInstructionsMarkdown] = useState(CLEAN_SAMPLE_MD);
  const [activeOutput, setActiveOutput] = useState<ContextTargetId | "lock">(
    "agents"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedSkills = useMemo(
    () =>
      skills
        .filter((s) => selectedSlugs.includes(s.slug))
        .map((s) => ({
          slug: s.slug,
          category: s.category,
          title: s.title,
          description: s.description,
          digest: computeSyncDigest(`${s.slug}:${s.category}:${s.description}`),
        })),
    [selectedSlugs, skills]
  );

  const report = useMemo(
    () =>
      compileContextBundle({
        projectName,
        instructionsMarkdown,
        selectedSkills,
        repoSlug,
        generatedAt: "2026-12-30T00:00:00.000Z",
      }),
    [instructionsMarkdown, projectName, repoSlug, selectedSkills]
  );

  const activeFile =
    activeOutput === "lock"
      ? {
          path: "pluto.lock.json",
          content: report.lockfileJson,
          tokens: 0,
        }
      : report.compiledFiles.find((f) => f.target === activeOutput) ??
        report.compiledFiles[0];

  async function copyContent(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  function downloadFile(filename: string, content: string) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.split("/").pop() || "AGENTS.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      <header className="mx-auto flex w-full max-w-[1100px] items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.12em]">
          <Link
            href="/"
            className="text-[#737373] transition-colors hover:text-[#F5F5F5]"
          >
            ← Pluto
          </Link>
          <span className="text-[#333333]">/</span>
          <span className="text-[#F5F5F5]">Context Compiler</span>
        </div>

        <nav
          aria-label="Compiler navigation"
          className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.08em] sm:gap-5"
        >
          <Link
            href="/skills"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Skills
          </Link>
          <Link
            href="/audit"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Audit
          </Link>
          <Link
            href="/evals"
            className="hidden text-[#737373] transition-colors hover:text-[#F5F5F5] sm:inline"
          >
            Evals
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-[#737373] transition-colors hover:text-[#F5F5F5]"
          >
            Search ⌘K
          </button>
          <button
            type="button"
            onClick={() => openConnect("mcp")}
            className="cursor-pointer rounded-[2px] bg-[#FFFFFF] px-3 py-1.5 font-sans text-[12px] font-medium normal-case tracking-normal text-[#080808] transition-colors hover:bg-[#E4E4E4]"
          >
            Connect Agent
          </button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1100px] flex-1 px-6 pb-24 pt-6 sm:px-10">
        <div className="mb-10 flex flex-col gap-4 border-b border-white/[0.08] pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[32px] font-normal tracking-[-0.03em] text-[#F5F5F5] sm:text-[40px]">
              Context Compiler &amp; Rule Sync
            </h1>
            <p className="mt-2 max-w-2xl text-[14px] leading-[1.6] text-[#8E8E8E]">
              Lint root agent instructions for token bloat and contradictions,
              then compile progressive-disclosure configs across{" "}
              <code className="font-mono text-[#D4D4D4]">AGENTS.md</code>,{" "}
              <code className="font-mono text-[#D4D4D4]">CLAUDE.md</code>,
              Cursor, Copilot, Gemini CLI, and{" "}
              <code className="font-mono text-[#D4D4D4]">pluto.lock.json</code>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyContent("cli", "pnpm context:lint")}
            className="shrink-0 self-start rounded-[2px] border border-white/[0.12] bg-[#0E0E0E] px-3 py-2 font-mono text-[11px] text-[#D4D4D4] transition-colors hover:border-white/[0.28] hover:text-[#FFFFFF] md:self-auto"
          >
            {copiedKey === "cli" ? "Copied: pnpm context:lint" : "$ pnpm context:lint"}
          </button>
        </div>

        {/* KPI Bar */}
        <section
          aria-label="Context metrics"
          className="mb-8 grid grid-cols-2 gap-px border border-white/[0.08] bg-white/[0.08] sm:grid-cols-4"
        >
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Context Grade
            </span>
            <span className="mt-1 block text-[28px] font-normal tracking-[-0.03em] text-[#F5F5F5]">
              {report.grade}{" "}
              <span className="font-mono text-[14px] text-[#8E8E8E]">
                {report.score}/100
              </span>
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Estimated Overhead
            </span>
            <span className="mt-1 block font-mono text-[24px] text-[#F5F5F5]">
              ~{report.estimatedTokens}{" "}
              <span className="text-[12px] text-[#8E8E8E]">tok</span>
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              128k Window Share
            </span>
            <span className="mt-1 block font-mono text-[24px] text-[#A3A3A3]">
              {report.contextWindowPct128k}%
            </span>
          </div>
          <div className="bg-[#0A0A0A] p-4">
            <span className="block font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E]">
              Lint Issues
            </span>
            <span className="mt-1 block font-mono text-[24px] text-[#F5F5F5]">
              {report.issues.length}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left column: Input & Skill Selector */}
          <div className="space-y-6 lg:col-span-6">
            <section
              aria-label="Project instructions input"
              className="border border-white/[0.08] bg-[#0C0C0C] p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
                  Root Directives ({report.lineCount} lines)
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setInstructionsMarkdown(BLOATED_SAMPLE_MD)}
                    className="text-[#8E8E8E] underline decoration-white/20 underline-offset-4 hover:text-[#F5F5F5]"
                  >
                    Load Conflicting Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstructionsMarkdown(CLEAN_SAMPLE_MD)}
                    className="text-[#8E8E8E] underline decoration-white/20 underline-offset-4 hover:text-[#F5F5F5]"
                  >
                    Load Clean Sample
                  </button>
                </div>
              </div>

              <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="compile-project-name"
                    className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]"
                  >
                    Project
                  </label>
                  <input
                    id="compile-project-name"
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full rounded-[2px] border border-white/[0.12] bg-[#080808] px-3 py-1.5 font-mono text-[12px] text-[#F5F5F5] focus:border-[#F5F5F5] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="compile-repo-slug"
                    className="mb-1 block font-mono text-[10px] uppercase tracking-[0.08em] text-[#6E6E6E]"
                  >
                    Skills Repo
                  </label>
                  <input
                    id="compile-repo-slug"
                    type="text"
                    value={repoSlug}
                    onChange={(e) => setRepoSlug(e.target.value)}
                    className="w-full rounded-[2px] border border-white/[0.12] bg-[#080808] px-3 py-1.5 font-mono text-[12px] text-[#F5F5F5] focus:border-[#F5F5F5] focus:outline-none"
                  />
                </div>
              </div>

              <label className="sr-only" htmlFor="compile-rules-textarea">
                Project rules markdown
              </label>
              <textarea
                id="compile-rules-textarea"
                value={instructionsMarkdown}
                onChange={(e) => setInstructionsMarkdown(e.target.value)}
                rows={9}
                spellCheck={false}
                className="w-full rounded-[2px] border border-white/[0.12] bg-[#080808] p-3 font-mono text-[12px] leading-[1.6] text-[#D4D4D4] focus:border-[#F5F5F5] focus:outline-none"
              />
            </section>

            {/* Lint Results */}
            <section
              aria-label="Context linter diagnostics"
              className="border border-white/[0.08] bg-[#0A0A0A] p-5"
            >
              <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
                Context Linter Diagnostics
              </h2>
              {report.issues.length === 0 ? (
                <p className="mt-3 font-mono text-[12px] text-[#D4D4D4]">
                  Zero contradictions, bloat warnings, or duplicate headers found.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {report.issues.map((issue) => (
                    <li
                      key={issue.id}
                      className="border border-white/[0.08] bg-[#080808] p-3"
                    >
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span
                          className={`px-1.5 py-0.5 uppercase ${
                            issue.severity === "error"
                              ? "bg-[#F5F5F5] text-[#080808]"
                              : "border border-white/20 text-[#D4D4D4]"
                          }`}
                        >
                          {issue.severity}
                        </span>
                        <span className="text-[#8E8E8E]">{issue.ruleId}</span>
                        {issue.line ? (
                          <span className="text-[#525252]">line {issue.line}</span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-[13px] text-[#F5F5F5]">
                        {issue.message}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#8E8E8E]">
                        Fix: {issue.suggestion}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Skills Pinning */}
            <section
              aria-label="Skill bundle selector"
              className="border border-white/[0.08] bg-[#0A0A0A] p-5"
            >
              <h2 className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#737373]">
                Pinned Skills ({selectedSlugs.length})
              </h2>
              <div className="mt-3 space-y-3">
                {CATEGORY_CONFIGS.map((cat) => {
                  const catSkills = skills.filter((s) => s.category === cat.id);
                  if (catSkills.length === 0) return null;
                  return (
                    <div key={cat.id}>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#525252]">
                        {cat.label}
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {catSkills.map((s) => {
                          const active = selectedSlugs.includes(s.slug);
                          return (
                            <button
                              key={s.slug}
                              type="button"
                              onClick={() => toggleSkill(s.slug)}
                              className={`border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                                active
                                  ? "border-[#F5F5F5] bg-[#F5F5F5] text-[#080808]"
                                  : "border-white/[0.1] text-[#8E8E8E] hover:text-[#F5F5F5]"
                              }`}
                            >
                              {s.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right column: Multi-IDE Output & Lockfile */}
          <section
            aria-label="Compiled target configurations"
            className="flex flex-col border border-white/[0.08] bg-[#0C0C0C] lg:col-span-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] p-4">
              <div className="flex flex-wrap gap-1 font-mono text-[11px]">
                {(
                  [
                    { id: "agents", label: "AGENTS.md" },
                    { id: "claude", label: "CLAUDE.md" },
                    { id: "cursor", label: "Cursor .mdc" },
                    { id: "copilot", label: "Copilot" },
                    { id: "gemini", label: "Gemini" },
                    { id: "lock", label: "pluto.lock" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveOutput(tab.id)}
                    className={`px-2.5 py-1 transition-colors ${
                      activeOutput === tab.id
                        ? "bg-[#F5F5F5] text-[#080808]"
                        : "text-[#8E8E8E] hover:text-[#F5F5F5]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {activeFile ? (
              <div className="flex flex-1 flex-col p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#8E8E8E]">
                    {activeFile.path}
                    {activeFile.tokens > 0 ? ` (~${activeFile.tokens} tok)` : ""}
                  </span>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(activeFile.path, activeFile.content)
                      }
                      className="text-[#8E8E8E] underline decoration-white/20 underline-offset-4 hover:text-[#F5F5F5]"
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyContent(activeFile.path, activeFile.content)
                      }
                      className="rounded-[2px] bg-[#FFFFFF] px-3 py-1 font-sans text-[12px] font-medium text-[#080808] hover:bg-[#E4E4E4]"
                    >
                      {copiedKey === activeFile.path ? "Copied" : "Copy File"}
                    </button>
                  </div>
                </div>
                <pre className="flex-1 overflow-auto border border-white/[0.08] bg-[#080808] p-4 font-mono text-[12px] leading-[1.6] text-[#D4D4D4]">
                  <code>{activeFile.content}</code>
                </pre>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
