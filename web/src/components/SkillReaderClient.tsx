"use client";

import { useState } from "react";
import Link from "next/link";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { usePluto } from "@/components/PlutoContext";
import { getCategoryLabel, type SkillDocument, type SkillSummary } from "@/lib/types";

interface SkillReaderClientProps {
  skill: SkillDocument;
  prevSkill: SkillSummary | null;
  nextSkill: SkillSummary | null;
}

export function SkillReaderClient({
  skill,
  prevSkill,
  nextSkill,
}: SkillReaderClientProps) {
  const {
    selectedSlugs,
    toggleSkill,
    repoSlug,
    setSearchOpen,
    openConnect,
  } = usePluto();

  const [viewMode, setViewMode] = useState<"rendered" | "raw">("rendered");
  const [copiedCli, setCopiedCli] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);

  const inStack = selectedSlugs.includes(skill.slug);
  const cliCommand = `npx skills add ${repoSlug || "asadalpha/pluto-ai"} --skill ${skill.slug}`;

  async function copyCli() {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  async function copyRaw() {
    try {
      await navigator.clipboard.writeText(skill.rawContent);
      setCopiedRaw(true);
      setTimeout(() => setCopiedRaw(false), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-[#080808]">
      {/* Top bar */}
      <header className="mx-auto flex w-full max-w-[860px] items-center justify-between px-6 py-6 sm:px-8">
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.12em]">
          <Link
            href="/"
            className="text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
          >
            ← Index
          </Link>
          <span className="text-[#333333]">/</span>
          <Link
            href="/skills"
            className="text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
          >
            Grid
          </Link>
        </div>

        <div className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.08em]">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
          >
            Search ⌘K
          </button>
          <button
            type="button"
            onClick={() => openConnect("agents")}
            className="text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
          >
            AGENTS.md ({selectedSlugs.length})
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[860px] flex-1 px-6 pb-24 pt-4 sm:px-8">
        {/* Skill title & metadata */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.08em] text-[#525252]">
            <span>{getCategoryLabel(skill.category)}</span>
            <span>·</span>
            <span>{skill.slug}</span>
            <span>·</span>
            <span>{skill.license}</span>
            {skill.metadata.version && (
              <>
                <span>·</span>
                <span>v{skill.metadata.version}</span>
              </>
            )}
            <span>·</span>
            <span>{skill.lineCount} lines</span>
          </div>

          <h1 className="text-[32px] font-normal tracking-[-0.03em] text-[#F5F5F5] sm:text-[40px]">
            {skill.title}
          </h1>

          <p className="max-w-2xl text-[15px] leading-[1.65] text-[#B5B5B5]">
            {skill.summary}
          </p>

          <p className="max-w-2xl font-mono text-[12px] leading-[1.6] text-[#6E6E6E]">
            Trigger: {skill.description}
          </p>
        </div>

        {/* Action controls */}
        <div className="mt-8 space-y-3 border-y border-white/[0.08] py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleSkill(skill.slug)}
                className={`cursor-pointer rounded-[2px] px-4 py-2 text-[12.5px] font-medium transition-colors ${
                  inStack
                    ? "bg-[#FFFFFF] text-[#080808] hover:bg-[#E4E4E4]"
                    : "border border-white/20 bg-transparent text-[#F5F5F5] hover:border-white/45"
                }`}
              >
                {inStack ? "✓ Added to AGENTS.md" : "+ Add to AGENTS.md"}
              </button>

              <button
                type="button"
                onClick={copyRaw}
                className="cursor-pointer rounded-[2px] border border-white/10 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#A3A3A3] hover:border-white/30 hover:text-[#F5F5F5] transition-colors"
              >
                {copiedRaw ? "Copied Raw" : "Copy SKILL.md"}
              </button>

              <a
                href={skill.rawPath}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-[2px] border border-white/10 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.06em] text-[#6E6E6E] hover:border-white/30 hover:text-[#F5F5F5] transition-colors"
              >
                Raw URL ↗
              </a>
            </div>

            <div className="flex items-center rounded-[2px] border border-white/10 p-0.5 font-mono text-[11px] uppercase tracking-[0.06em]">
              <button
                type="button"
                onClick={() => setViewMode("rendered")}
                className={`rounded-[1px] px-2.5 py-1 transition-colors ${
                  viewMode === "rendered"
                    ? "bg-white/12 text-[#F5F5F5]"
                    : "text-[#6E6E6E] hover:text-[#D4D4D4]"
                }`}
              >
                Rendered
              </button>
              <button
                type="button"
                onClick={() => setViewMode("raw")}
                className={`rounded-[1px] px-2.5 py-1 transition-colors ${
                  viewMode === "raw"
                    ? "bg-white/12 text-[#F5F5F5]"
                    : "text-[#6E6E6E] hover:text-[#D4D4D4]"
                }`}
              >
                Raw
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[2px] border border-white/[0.08] bg-[#0D0D0D] px-3.5 py-2.5">
            <code className="overflow-x-auto whitespace-nowrap font-mono text-[12px] text-[#D4D4D4]">
              {cliCommand}
            </code>
            <button
              type="button"
              onClick={copyCli}
              className="shrink-0 font-mono text-[11px] uppercase tracking-[0.08em] text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
            >
              {copiedCli ? "Copied" : "Copy CLI"}
            </button>
          </div>
        </div>

        {/* Skill content */}
        <article className="mt-10">
          {viewMode === "rendered" ? (
            <MarkdownRenderer markdown={skill.body} />
          ) : (
            <pre className="overflow-x-auto rounded-[2px] border border-white/[0.09] bg-[#0D0D0D] p-5 font-mono text-[13px] leading-[1.65] text-[#D4D4D4]">
              <code>{skill.rawContent}</code>
            </pre>
          )}
        </article>

        {/* Bottom Prev / Next navigation */}
        <nav
          aria-label="Skill navigation"
          className="mt-16 flex items-center justify-between border-t border-white/[0.08] pt-6 text-[13px]"
        >
          {prevSkill ? (
            <Link
              href={`/skills/${prevSkill.slug}`}
              className="group text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
            >
              <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#525252]">
                Previous
              </span>
              <span className="text-[#D4D4D4] group-hover:text-[#FFFFFF]">
                ← {prevSkill.title}
              </span>
            </Link>
          ) : (
            <span />
          )}

          {nextSkill ? (
            <Link
              href={`/skills/${nextSkill.slug}`}
              className="group text-right text-[#6E6E6E] hover:text-[#F5F5F5] transition-colors"
            >
              <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[#525252]">
                Next
              </span>
              <span className="text-[#D4D4D4] group-hover:text-[#FFFFFF]">
                {nextSkill.title} →
              </span>
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </main>
    </div>
  );
}
